import { create } from "zustand";
import { archiveApi } from "@/api/archiveApi";
import {
  mapArchiveCompany,
  mapArchiveRecord,
  mapArchiveSubmission,
} from "@/lib/archiveMapper";
import type { ArchiveCompany, ArchiveRecord, ArchiveSubmission } from "@/types/archive";
import type {
  ArchiveReportReason,
  ArchiveCompanyItem,
  ArchiveSearchParams,
  ArchiveCardDto,
} from "@/api/archiveApi";


interface ArchivePreviewState {
  companies: ArchiveCompany[];
  companySummaries: ArchiveCompanyItem[];
  companiesLoading: boolean;
  companiesError: boolean;
  archivesLoaded: boolean;
  loadCompanies: () => Promise<void>;
  records: ArchiveRecord[];
  liked: Record<string, boolean>;
  addedCount: number;
  toast: string;
  reset: () => void;
  loading: boolean;
  loadingMore: boolean;
  archivesError: boolean;
  nextCursor: string | null;
  hasNext: boolean;
  searchParams: ArchiveSearchParams;

  loadArchives: (
    params?: ArchiveSearchParams
  ) => Promise<void>;

  loadMoreArchives: () => Promise<void>;
  toggleLike: (id: string) => Promise<void>;
  addRecord: (
    submission: ArchiveSubmission,
    firsthandConfirmed: boolean
  ) => Promise<boolean>;
  reportRecord: (
    id: string,
    reason: ArchiveReportReason
  ) => Promise<boolean>;
  deleteRecord: (id: string) => Promise<boolean>;
  notify: (message: string) => void;
}
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let requestVersion = 0;
let companyRequestVersion = 0;
let archiveSessionVersion = 0;

let archiveAbortController: AbortController | null = null;
let companyController: AbortController | null = null;
const seenArchiveCursors = new Set<string>();
const pendingLikes = new Set<string>();
const pendingReports = new Set<string>();
const pendingDeletes = new Set<string>();

function mapArchivePage(archives: ArchiveCardDto[]) {
  const companies = Array.from(
    new Map(
      archives.map((archive) => [
        archive.company.companyId,
        mapArchiveCompany(archive.company),
      ])
    ).values()
  );

  const records = archives.map((archive) =>
    mapArchiveRecord(archive, archive.archiveId)
  );

  const liked: Record<string, boolean> = {};

  for (const archive of archives) {
    for (const question of archive.questions) {
      liked[String(question.questionId)] = question.liked;
    }
  }

  return { companies, records, liked };
}

const initialState = () => ({
  companies: [] as ArchiveCompany[],
  companySummaries: [] as ArchiveCompanyItem[],
  companiesLoading: false,
  companiesError: false,
  archivesLoaded: false,
  records: [] as ArchiveRecord[],
  liked: {} as Record<string, boolean>,
  addedCount: 0,
  toast: "",
  loading: false,
  loadingMore: false,
  archivesError: false,
  nextCursor: null as string | null,
  hasNext: false,
  searchParams: {
    sort: "LATEST",
    size: 6,
  } as ArchiveSearchParams,
});

export const useArchivePreviewStore = create<ArchivePreviewState>((set, get) => ({
  ...initialState(),
  loadCompanies: async () => {
    const version = ++companyRequestVersion;

    companyController?.abort();
    const controller = new AbortController();
    companyController = controller;
    set({ companiesLoading: true, companiesError: false });

    try {
      const summaries: ArchiveCompanyItem[] = [];
      const seenCursors = new Set<string>();
      let cursor: string | undefined;

      while (true) {
        const result = await archiveApi.getCompanies({
          cursor,
          size: 20,
        }, controller.signal);

        if (version !== companyRequestVersion) return;

        summaries.push(...result.companies);

        if (!result.hasNext) break;

        if (
          !result.nextCursor ||
          seenCursors.has(result.nextCursor)
        ) {
          throw new Error("기업 목록 페이지네이션 오류");
        }

        seenCursors.add(result.nextCursor);
        cursor = result.nextCursor;
      }

      set({
        companySummaries: Array.from(
          new Map(
            summaries.map((company) => [
              company.companyId,
              company,
            ])
          ).values()
        ),
      });
    } catch (error) {
      if (version !== companyRequestVersion) return;

      set({ companiesError: true });
      console.error("기업별 질문 수 조회 실패:", error);
      get().notify("기업별 질문 수를 불러오지 못했어요.");
    } finally {
      if (version === companyRequestVersion) {
        set({ companiesLoading: false });
      }
    }
  },
  loadArchives: async (params) => {
    const searchParams: ArchiveSearchParams = {
      ...(params ?? get().searchParams),
      cursor: undefined,
      size: params?.size ?? get().searchParams.size ?? 6,
    };

    seenArchiveCursors.clear();
    archiveAbortController?.abort();

    const controller = new AbortController();
    archiveAbortController = controller;

    const version = ++requestVersion;

    set({
      searchParams,
      loading: true,
      archivesLoaded: false,
      loadingMore: false,
      archivesError: false,
      records: [],
      companies: [],
      liked: {},
      nextCursor: null,
      hasNext: false,
    });

    try {
      const result = await archiveApi.getArchives(
        searchParams,
        controller.signal
      );

      if (
        version !== requestVersion ||
        controller.signal.aborted
      ) {
        return;
      }

      if (result.hasNext && !result.nextCursor) {
        throw new Error("다음 페이지 커서가 없습니다.");
      }
      set({
        archivesLoaded: true,
        ...mapArchivePage(result.archives),
        nextCursor: result.nextCursor,
        hasNext: result.hasNext,
      });
    } catch (error) {
      if (
        version !== requestVersion ||
        controller.signal.aborted
      ) {
        return;
      }

      console.error("기출 질문 조회 실패:", error);

      set({ archivesError: true });

      get().notify(
        "기출 질문을 불러오지 못했어요."
      );
    } finally {
      if (version === requestVersion) {
        set({ loading: false });
      }
    }
  },

  loadMoreArchives: async () => {
    const {
      loading,
      loadingMore,
      hasNext,
      nextCursor,
      searchParams,
    } = get();

    if (
      loading ||
      loadingMore ||
      !hasNext ||
      !nextCursor
    ) {
      return;
    }

    const version = requestVersion;
    const controller = new AbortController();

    archiveAbortController = controller;

    set({
      loadingMore: true,
      archivesError: false,
    });

    try {
      const result = await archiveApi.getArchives(
        {
          ...searchParams,
          cursor: nextCursor,
        },
        controller.signal
      );

      if (
        version !== requestVersion ||
        controller.signal.aborted
      ) {
        return;
      }

      if (
        result.hasNext &&
        (
          !result.nextCursor ||
          result.nextCursor === nextCursor ||
          seenArchiveCursors.has(result.nextCursor)
        )
      ) {
        throw new Error("페이지네이션 커서 오류");
      }

      const page = mapArchivePage(result.archives);
      seenArchiveCursors.add(nextCursor);

      set((previous) => ({
        companies: Array.from(
          new Map(
            [...previous.companies, ...page.companies]
              .map((company) => [company.id, company])
          ).values()
        ),

        records: Array.from(
          new Map(
            [...previous.records, ...page.records]
              .map((record) => [record.id, record])
          ).values()
        ),

        liked: {
          ...previous.liked,
          ...page.liked,
        },

        nextCursor: result.nextCursor,
        hasNext: result.hasNext,
      }));
    } catch (error) {
      if (
        version !== requestVersion ||
        controller.signal.aborted
      ) {
        return;
      }

      console.error("추가 면접 기록 조회 실패:", error);

      set({ archivesError: true });

      get().notify(
        "추가 질문을 불러오지 못했어요."
      );
    } finally {
      if (version === requestVersion) {
        set({ loadingMore: false });
      }
    }
  },
  reset: () => {
    requestVersion++;
    companyRequestVersion++;
    archiveSessionVersion++;
    companyController?.abort();
    companyController = null;
    pendingLikes.clear();
    pendingReports.clear();
    pendingDeletes.clear();

    seenArchiveCursors.clear();
    archiveAbortController?.abort();
    archiveAbortController = null;

    if (toastTimer !== null) {
      clearTimeout(toastTimer);
    }

    toastTimer = null;

    set(initialState());
  },
  notify: (message) => {
    if (toastTimer !== null) clearTimeout(toastTimer);
    set({ toast: message });
    toastTimer = setTimeout(() => { set({ toast: "" }); toastTimer = null; }, 2400);
  },

  toggleLike: async (id) => {
    const questionId = Number(id);

    if (!Number.isSafeInteger(questionId) || questionId <= 0) {
      return;
    }

    if (pendingLikes.has(id)) return;

    pendingLikes.add(id);
    const version = archiveSessionVersion;

    try {
      const result = get().liked[id]
        ? await archiveApi.unlikeQuestion(questionId)
        : await archiveApi.likeQuestion(questionId);

      if (version !== archiveSessionVersion) return;

      set((previous) => ({
        liked: {
          ...previous.liked,
          [id]: result.liked,
        },
        records: previous.records.map((record) => ({
          ...record,
          questions: record.questions.map((question) =>
            question.id === id
              ? {
                ...question,
                likes: result.likeCount,
              }
              : question
          ),
        })),
      }));
    } catch (error) {
      if (version !== archiveSessionVersion) return;

      console.error("좋아요 처리 실패:", error);
      get().notify("좋아요를 처리하지 못했어요.");
    } finally {
      if (version === archiveSessionVersion) pendingLikes.delete(id);
    }
  },

  addRecord: async (submission, firsthandConfirmed) => {
    const version = archiveSessionVersion;
    const questions = submission.questions
      .map((question) => question.trim())
      .filter(Boolean);

    if (
      questions.length === 0 ||
      questions.length > 20 - get().addedCount
    ) {
      return false;
    }

    try {
      const request = mapArchiveSubmission(
        submission,
        firsthandConfirmed
      );

      await archiveApi.createArchive(request);
    } catch (error) {
      if (version !== archiveSessionVersion) return false;
      console.error("기출 질문 등록 실패:", error);
      get().notify("질문 등록에 실패했어요.");
      return false;
    }

    if (version !== archiveSessionVersion) return false;
    set((previous) => ({
      addedCount: previous.addedCount + questions.length,
    }));

    await Promise.all([
      get().loadArchives(),
      get().loadCompanies(),
    ]);

    if (version !== archiveSessionVersion) return false;
    get().notify(`질문 ${questions.length}개를 등록했어요.`);
    return true;
  },
  reportRecord: async (id, reason) => {
    const archiveId = Number(id);
    const record = get().records.find(
      (item) => item.id === id
    );

    if (
      !Number.isSafeInteger(archiveId) ||
      archiveId <= 0 ||
      !record ||
      record.mine ||
      record.reported ||
      pendingReports.has(id)
    ) {
      return false;
    }

    pendingReports.add(id);
    const version = archiveSessionVersion;

    try {
      await archiveApi.reportArchive(
        archiveId,
        reason
      );

      if (version !== archiveSessionVersion) return false;

      set((previous) => ({
        records: previous.records.map((item) =>
          item.id === id
            ? { ...item, reported: true }
            : item
        ),
      }));

      get().notify("신고를 접수했어요.");
      return true;
    } catch (error) {
      if (version !== archiveSessionVersion) return false;

      console.error("면접 기록 신고 실패:", error);
      get().notify("신고를 접수하지 못했어요.");
      return false;
    } finally {
      if (version === archiveSessionVersion) pendingReports.delete(id);
    }
  },
  deleteRecord: async (id) => {
    const archiveId = Number(id);
    const record = get().records.find(
      (item) => item.id === id
    );

    if (
      !Number.isSafeInteger(archiveId) ||
      archiveId <= 0 ||
      !record?.mine ||
      pendingDeletes.has(id)
    ) {
      return false;
    }

    pendingDeletes.add(id);
    const version = archiveSessionVersion;

    try {
      await archiveApi.deleteArchive(archiveId);

      if (version !== archiveSessionVersion) return false;

      set((previous) => {
        const liked = { ...previous.liked };

        for (const question of record.questions) {
          delete liked[question.id];
        }

        return {
          records: previous.records.filter(
            (item) => item.id !== id
          ),
          liked,
        };
      });

      await get().loadCompanies();

      if (version !== archiveSessionVersion) return false;

      get().notify(
        `질문 ${record.questions.length}개를 삭제했어요.`
      );

      return true;
    } catch (error) {
      if (version !== archiveSessionVersion) return false;

      console.error("면접 기록 삭제 실패:", error);
      get().notify("면접 기록을 삭제하지 못했어요.");
      return false;
    } finally {
      if (version === archiveSessionVersion) pendingDeletes.delete(id);
    }
  },
}));
