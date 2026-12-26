import type {
  ArchiveCompany,
  ArchiveCompanyType,
  ArchiveFormat,
  ArchiveStage,
  ArchiveRecord,
  ArchiveSubmission,
} from "@/types/archive";

import type {
  ArchiveCardDto,
  ArchiveCompany as ServerCompany,
  ArchiveCompanyType as ServerCompanyType,
  ArchiveFormat as ServerFormat,
  ArchiveStage as ServerStage,
  ArchiveCreateRequest,
  CompanySearchItem,
} from "@/api/archiveApi";

// 기업 유형 변환
export const toServerCompanyType: Record<
  ArchiveCompanyType,
  ServerCompanyType
> = {
  large: "BIG_TECH_SW",
  service: "SERVICE",
  fintech: "FINANCE_IT",
};

export const fromServerCompanyType: Record<
  ServerCompanyType,
  ArchiveCompanyType
> = {
  BIG_TECH_SW: "large",
  SERVICE: "service",
  FINANCE_IT: "fintech",
};

// 면접 형식 변환
export const toServerFormat: Record<
  ArchiveFormat,
  ServerFormat
> = {
  qa: "QA",
  pt: "PT",
};

export const fromServerFormat: Record<
  ServerFormat,
  ArchiveFormat
> = {
  QA: "qa",
  PT: "pt",
};

// 면접 단계 변환
export const toServerStage: Record<
  ArchiveStage,
  ServerStage
> = {
  tech: "TECHNICAL",
  exec: "PERSONALITY",
};

export const fromServerStage: Record<
  ServerStage,
  ArchiveStage
> = {
  TECHNICAL: "tech",
  PERSONALITY: "exec",
};

// 기업 정보 변환
export function mapArchiveCompany(
  company: ServerCompany
): ArchiveCompany {
  return {
    id: String(company.companyId),
    name: company.name,
    display: company.name,
    listed: false,
    aliases: [],
  };
}

// 기업 자동완성 결과 변환
export function mapCompanySearch(
  company: CompanySearchItem
): ArchiveCompany {
  return {
    ...mapArchiveCompany(company),
    listed: company.source === "DART",
    aliases: company.matchedAlias
      ? [company.matchedAlias]
      : [],
  };
}

// 서버 면접 기록을 화면용 데이터로 변환
export function mapArchiveRecord(
  archive: ArchiveCardDto,
  order: number
): ArchiveRecord {
  return {
    id: String(archive.archiveId),
    companyId: String(archive.company.companyId),
    companyType: fromServerCompanyType[archive.companyType],
    format: fromServerFormat[archive.format],
    stage: fromServerStage[archive.stage],
    period: archive.interviewedOn,
    role: archive.jobRole ?? "",
    tip: archive.memo ?? "",
    mine: archive.mine,
    reported: archive.reported,
    order,
    questions: archive.questions.map((question) => ({
      id: String(question.questionId),
      text: question.content,
      likes: question.likeCount,
    })),
  };
}

// 화면의 등록 데이터를 서버 요청 형식으로 변환
export function mapArchiveSubmission(
  submission: ArchiveSubmission,
  firsthandConfirmed: boolean
): ArchiveCreateRequest {
  const companyId = Number(submission.company.id);

  const hasCompanyId =
    Number.isSafeInteger(companyId) && companyId > 0;

  return {
    ...(hasCompanyId
      ? { companyId }
      : { companyName: submission.company.display.trim() }),
    companyType: toServerCompanyType[submission.companyType],
    format: toServerFormat[submission.format],
    stage: toServerStage[submission.stage],
    jobRole: submission.role.trim() || undefined,
    interviewedOn: submission.period.slice(0, 7),
    memo: submission.tip.trim() || undefined,
    questions: submission.questions
      .map((question) => question.trim())
      .filter(Boolean),
    firsthandConfirmed,
  };
}
export function mapArchiveSearchParams(
  filters: import("@/types/archive").ArchiveFilters,
  sort: "latest" | "popular"
): import("@/api/archiveApi").ArchiveSearchParams {
  const companyId = Number(filters.companyId);

  return {
    companyId:
      Number.isSafeInteger(companyId) && companyId > 0
        ? companyId
        : undefined,

    companyType:
      filters.companyType === "all"
        ? undefined
        : toServerCompanyType[filters.companyType],

    stage:
      filters.stage === "all"
        ? undefined
        : toServerStage[filters.stage],

    format:
      filters.format === "all"
        ? undefined
        : toServerFormat[filters.format],

    jobRole:
      filters.role === "all" || filters.role === "기타"
        ? undefined
        : filters.role,

    sort: sort === "popular" ? "POPULAR" : "LATEST",

    size: 6,
  };
}