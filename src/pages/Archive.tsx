import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, X } from "lucide-react";
import Header from "@/components/common/Header";
import ArchiveCard from "@/components/archive/ArchiveCard";
import ArchiveForm from "@/components/archive/ArchiveForm";
import CompanySearch from "@/components/archive/CompanySearch";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { archiveCompanyLabels, archiveReportReasons, archiveRoles, filterArchiveRecords, initialArchiveFilters } from "@/lib/archiveDisplay";
import useArchivePreview from "@/hooks/useArchivePreview";
import { useAuthStore } from "@/store/authStore";
import { startKakaoLogin } from "@/lib/authRedirect";
import { useAlertStore } from "@/store/useAlertStore";
import type { ArchiveFilters, ArchiveRecord } from "@/types/archive";
import "@/components/archive/archive.css";
import type { ArchiveReportReason } from "@/api/archiveApi";
import { mapArchiveSearchParams } from "@/lib/archiveMapper";

export default function Archive() {
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const showAlert = useAlertStore((state) => state.showAlert);
  if (!isLoggedIn) {
    return <><Header /><main className="archive-page"><section className="hero"><div className="hero-bg"><div className="hero-glow" /></div><div className="wrap narrow archive-login"><h1>실제 면접에서 받은 질문</h1><p>로그인하면 다른 지원자들이 실제 면접에서 받은 질문을 볼 수 있어요. 내가 받은 질문도 공유할 수 있어요.</p><button type="button" className="btn ink" onClick={() => { try { startKakaoLogin(); } catch { showAlert("로그인을 준비하지 못했습니다. 다시 시도해 주세요."); } }}>카카오로 로그인하기</button></div></section></main></>;
  }
  return <><Header /><ArchiveWorkspace /></>;
}

function ArchiveWorkspace() {
  const model = useArchivePreview();
  const [params, setParams] = useSearchParams();
  const formView = params.get("view") === "new";
  const focusRecordId = params.get("record");
  const focusRecord = model.records.find((record) => record.id === focusRecordId);
  const [filters, setFilters] = useState<ArchiveFilters>(() => focusRecord ? { ...initialArchiveFilters, companyId: focusRecord.companyId } : initialArchiveFilters);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"arc" | "co">("arc");
  const [sort, setSort] = useState<"latest" | "popular">("latest");
  const loadArchives = model.loadArchives;

  const sessionVersion = useAuthStore(
    (state) => state.sessionVersion
  );

  const searchParams = useMemo(
    () => mapArchiveSearchParams(filters, sort),
    [filters, sort]
  );

  useEffect(() => {
    void loadArchives(searchParams);
  }, [loadArchives, searchParams, sessionVersion]);
  const focusRecordFound = Boolean(focusRecord);

  const focusQueryMatched =
    JSON.stringify(model.searchParams) ===
    JSON.stringify(searchParams);

  // 선택한 면접 기록으로 자동 스크롤
  useEffect(() => {
    if (
      !focusRecordId ||
      !focusRecordFound ||
      formView ||
      mode !== "arc" ||
      !focusQueryMatched ||
      model.loading ||
      model.loadingMore
    ) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      document
        .getElementById(`archive-record-${focusRecordId}`)
        ?.scrollIntoView({
          block: "start",
          behavior: "auto",
        });
    });

    return () => cancelAnimationFrame(frame);
  }, [
    focusRecordId,
    focusRecordFound,
    formView,
    mode,
    focusQueryMatched,
    model.loading,
    model.loadingMore,
  ]);
  const [dialog, setDialog] = useState<{ kind: "report" | "delete"; record: ArchiveRecord } | null>(null);
  const [reason, setReason] =
    useState<ArchiveReportReason | "">("");

  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const companies = useMemo(() => {
    const result = new Map(
      model.companies.map((company) => [
        company.id,
        company,
      ])
    );

    for (const company of model.companySummaries) {
      const id = String(company.companyId);

      if (!result.has(id)) {
        result.set(id, {
          id,
          name: company.name,
          display: company.name,
          listed: false,
          aliases: [],
        });
      }
    }

    return Array.from(result.values());
  }, [model.companies, model.companySummaries]);

  const companiesById = new Map(
    companies.map((company) => [company.id, company])
  );

  const counts = useMemo(() => {
    return Object.fromEntries(
      model.companySummaries.map((company) => [
        String(company.companyId),
        company.questionCount,
      ])
    );
  }, [model.companySummaries]);

  const totalQuestions = model.companySummaries.reduce(
    (sum, company) => sum + company.questionCount,
    0
  );
  const clearFocus = () => {
    if (!focusRecordId) return;
    const next = new URLSearchParams(params);
    next.delete("record");
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const changeFilter = <K extends keyof ArchiveFilters>(key: K, value: ArchiveFilters[K]) => {
    clearFocus();
    setFilters((previous) => ({ ...previous, [key]: value }));
  };
  const filtered = filterArchiveRecords(
    model.records,
    filters
  );

  const hasActiveFilters =
    filters.companyId !== null ||
    filters.companyType !== "all" ||
    filters.format !== "all" ||
    filters.stage !== "all" ||
    filters.role !== "all";

  const useSummaries = mode === "co" && !hasActiveFilters;
  const searchingRecord = mode === "arc" && !!focusRecordId &&
    /^[1-9]\d*$/.test(focusRecordId) && !focusRecordFound;
  const needsNextPage = mode === "co"
    ? hasActiveFilters
    : searchingRecord || (filters.role === "기타" && filtered.length === 0);
  const loadMoreArchives = model.loadMoreArchives;

  useEffect(() => {
    if (
      formView || !needsNextPage || !focusQueryMatched ||
      model.loading || model.loadingMore || model.archivesError ||
      !model.hasNext || !model.nextCursor
    ) return;
    void loadMoreArchives();
  }, [
    formView, needsNextPage, focusQueryMatched, model.loading,
    model.loadingMore, model.archivesError, model.hasNext,
    model.nextCursor, loadMoreArchives,
  ]);

  const listFailed = useSummaries ? model.companiesError : model.archivesError;
  const listBusy = useSummaries
    ? model.companiesLoading
    : !focusQueryMatched || model.loading ||
      (!listFailed && needsNextPage && model.hasNext);
  const retryList = () => {
    if (useSummaries) void model.loadCompanies();
    else if (model.hasNext && model.nextCursor) void loadMoreArchives();
    else void loadArchives(searchParams);
  };

  const filteredCompanyGroups = [
    ...new Set(filtered.map((record) => record.companyId)),
  ].map((companyId) => {
    const records = filtered.filter(
      (record) => record.companyId === companyId
    );

    return {
      companyId,
      companyType: records[0].companyType,
      questionCount: records.reduce(
        (sum, record) => sum + record.questions.length,
        0
      ),
      latest: records.reduce(
        (latest, record) =>
          record.period > latest ? record.period : latest,
        ""
      ),
    };
  });

  const companyGroups = (
    hasActiveFilters
      ? filteredCompanyGroups
      : model.companySummaries.map((company) => {
        const companyId = String(company.companyId);

        const record = model.records.find(
          (item) => item.companyId === companyId
        );

        return {
          companyId,
          companyType: record?.companyType,
          questionCount: company.questionCount,
          latest: company.latestInterviewedOn.slice(0, 7),
        };
      })
  ).sort(
    (a, b) =>
      b.questionCount - a.questionCount ||
      b.latest.localeCompare(a.latest)
  );
  const selectedCompany = filters.companyId ? companiesById.get(filters.companyId) : undefined;
  const goList = () => { const next = new URLSearchParams(params); next.delete("view"); next.delete("record"); setParams(next); window.scrollTo({ top: 0, behavior: "auto" }); };
  const openForm = () => { const next = new URLSearchParams(params); next.set("view", "new"); next.delete("record"); setParams(next); window.scrollTo({ top: 0, behavior: "auto" }); };
  const rows: { label: string; key: "companyType" | "format" | "stage" | "role"; values: [string, string][] }[] = [
    { label: "유형", key: "companyType", values: [["all", "전체"], ["large", "대기업 SW"], ["service", "서비스 기업"], ["fintech", "금융 IT"]] },
    { label: "형식", key: "format", values: [["all", "전체"], ["qa", "일반 면접"], ["pt", "PT 면접"]] },
    { label: "단계", key: "stage", values: [["all", "전체"], ["tech", "기술"], ["exec", "인성"]] },
    { label: "직무", key: "role", values: [["all", "전체"], ...archiveRoles.map((role): [string, string] => [role, role])] },
  ];

  return (
    <main className="archive-page">
      {focusRecordId &&
        model.archivesLoaded &&
        !focusRecordFound &&
        !formView &&
        focusQueryMatched &&
        !model.loading &&
        !model.loadingMore &&
        !model.archivesError &&
        !model.hasNext && (
          <p
            className="wrap narrow archive-record-missing"
            role="status"
          >
            선택한 면접 기록을 찾지 못했어요.
            아래 목록에서 다시 선택해 주세요.
          </p>
        )}
      {formView ? <ArchiveForm companies={companies} records={model.records} remaining={model.remainingQuestions} onBack={goList} onSubmit={async (submission, firsthandConfirmed) => {
        const success = await model.addRecord(
          submission,
          firsthandConfirmed
        );

        if (!success) return false;

        setFilters(initialArchiveFilters);
        setSort("latest");
        setMode("arc");
        setQuery("");
        goList();

        return true;
      }} /> : (
        <>
          <section className="hero"><div className="hero-bg"><div className="hero-glow" /></div><div className="wrap archive-hero-content">
            <h1>{"실제 면접에서 받은 질문".split(" ").map((word, index) => <span key={word}><span className="dv-w" style={{ animationDelay: `${0.05 + index * .08}s` }}>{word}</span>{" "}</span>)}</h1>
            <p className="dv-up dv-d1">지원자들이 직접 겪은 질문을 회사별로 모았어요.<br />마음에 드는 질문은 하트로 저장해 두고 면접 전에 다시 보세요.</p>
            <div className="stat">
              {model.companiesLoading ? (
                <span>질문 수를 불러오고 있어요.</span>
              ) : model.companiesError ? (
                <button type="button" onClick={() => void model.loadCompanies()}>
                  회사별 질문 수 다시 불러오기
                </button>
              ) : (
                <>
                  질문 <b>{totalQuestions}</b>개, 회사{" "}
                  <b>{model.companySummaries.length}</b>곳
                </>
              )}
            </div>
            <CompanySearch companies={companies} query={query} onQueryChange={setQuery} counts={counts} onSelect={(company) => { changeFilter("companyId", company.id); setQuery(""); setMode("arc"); }} />
            {selectedCompany && <div><span className="picked">{selectedCompany.display}{selectedCompany.name !== selectedCompany.display && <span className="picked-legal">{selectedCompany.name}</span>}<button type="button" aria-label="회사 선택 해제" onClick={() => changeFilter("companyId", null)}><X size={13} aria-hidden="true" /></button></span></div>}
          </div></section>
          <section className="archive-list-section"><div className="wrap narrow archive-list-content">
            <div className="panel filters">{rows.map((row) => <div className="frow" key={row.key} role="group" aria-label={`${row.label} 필터`}><span className="lb">{row.label}</span>{row.values.map(([value, label]) => <button type="button" className={`chip ${filters[row.key] === value ? "on" : ""}`} aria-pressed={filters[row.key] === value} key={value} onClick={() => {
              if (row.key === "companyType") changeFilter("companyType", value as ArchiveFilters["companyType"]);
              else if (row.key === "format") changeFilter("format", value as ArchiveFilters["format"]);
              else if (row.key === "stage") changeFilter("stage", value as ArchiveFilters["stage"]);
              else changeFilter("role", value);
            }}>{label}</button>)}</div>)}</div>
            <div className="archive-list-toolbar"><div className="archive-list-total"><span aria-live="polite">{listBusy ? "집계 중…" : listFailed ? "조회 실패" : mode === "arc" ? `면접 ${filtered.length}건, 질문 ${filtered.reduce((sum, record) => sum + record.questions.length, 0)}개` : `질문 많은 순으로 회사 ${companyGroups.length}곳`}</span>{mode === "arc" && <div className="seg" role="group" aria-label="정렬">{([['latest', '최신순'], ['popular', '인기순']] as const).map(([value, label]) => <button type="button" key={value} className={sort === value ? "on" : ""} aria-pressed={sort === value} onClick={() => { clearFocus(); setSort(value); }}>{label}</button>)}</div>}</div><div className="seg" role="group" aria-label="목록 보기 방식">{([['arc', '면접별 보기'], ['co', '회사별 보기']] as const).map(([value, label]) => <button type="button" key={value} className={mode === value ? "on" : ""} aria-pressed={mode === value} onClick={() => { clearFocus(); setMode(value); }}>{label}</button>)}</div></div>
            {listBusy ? (
              <p className="archive-last" role="status">
                {mode === "co" ? "회사별 질문을 집계하고 있어요." : "면접 기록을 불러오고 있어요."}
              </p>
            ) : listFailed && (mode === "co" || !filtered.length) ? (
              <div className="empty-state" role="alert">
                <p>목록을 불러오지 못했어요.</p>
                <button type="button" className="btn ghost" onClick={retryList}>다시 시도</button>
              </div>
            ) : (mode === "arc" ? filtered.length === 0 : companyGroups.length === 0) ? <div className="empty-state"><h3>{selectedCompany ? `‘${selectedCompany.display}’에서 받은 질문은 아직 없어요` : "조건에 맞는 질문이 아직 없어요"}</h3><p>처음으로 공유해 보세요. 다음 지원자에게 가장 현실적인 준비 자료가 돼요.</p><button type="button" className="btn ink" onClick={openForm}><Plus size={17} aria-hidden="true" />질문 등록</button><button type="button" className="archive-reset" onClick={() => { clearFocus(); setFilters(initialArchiveFilters); setQuery(""); }}>필터 초기화</button></div>
              : mode === "arc" ? <><div className="list">{filtered.map((record) => <ArchiveCard key={record.id} record={record} defaultExpanded={record.id === focusRecordId} highlight={record.id === focusRecordId} company={companiesById.get(record.companyId)!} liked={model.liked} popular={sort === "popular"} onLike={model.toggleLike} onReport={() => { setDialog({ kind: "report", record }); setReason(""); }} onDelete={() => setDialog({ kind: "delete", record })} />)}</div>{model.hasNext ? (
                <button
                  type="button"
                  className="btn ghost archive-more"
                  disabled={model.loading || model.loadingMore}
                  onClick={() => {
                    void model.loadMoreArchives();
                  }}
                >
                  {model.loadingMore
                    ? "불러오는 중..."
                    : model.archivesError ? "추가 조회 다시 시도" : "면접 더 보기"}
                </button>
              ) : (
                !model.loading &&
                !model.archivesError &&
                model.records.length > 6 && (
                  <p className="archive-last">
                    마지막 면접이에요
                  </p>
                )
              )}
              </>
                : <div className="cogrid">{companyGroups.map((group, index) => <button type="button" className={`cocard glow-${index % 3}`} key={group.companyId} onClick={() => { changeFilter("companyId", group.companyId); setMode("arc"); }}><span><span className="n">{companiesById.get(group.companyId)?.display}</span><span className="s">{group.companyType
                  ? `${archiveCompanyLabels[group.companyType]}, `
                  : ""}
                  최근 {group.latest.replaceAll("-", ".")}</span></span><span className="c"><span>질문</span><b>{group.questionCount}</b><span>개</span></span></button>)}</div>}
          </div></section>
          <button type="button" className="fab" onClick={openForm}><Plus size={17} aria-hidden="true" />질문 등록</button>
        </>
      )}
      <Dialog open={dialog !== null} onOpenChange={(open) => {
        if (!open && !reporting && !deleting) {
          setDialog(null);
        }
      }}><DialogContent className="archive-dialog rounded-[28px] p-0 sm:max-w-[400px]" showCloseButton={false}><div className="archive-page archive-modal"><div className="sheet">
        <DialogTitle>{dialog?.kind === "delete" ? "이 면접 기록을 삭제할까요?" : "이 면접 기록을 신고할까요?"}</DialogTitle>
        <DialogDescription>{dialog?.kind === "delete" ? `함께 등록한 질문 ${dialog.record.questions.length}개가 모두 삭제돼요.` : "사유를 골라 주세요. 같은 기록은 한 번만 신고할 수 있어요."}</DialogDescription>
        {dialog?.kind === "report" && <><div className="quote"><b>{companiesById.get(dialog.record.companyId)?.display}</b> {dialog.record.period.replaceAll("-", ".")}<br />{dialog.record.questions[0]?.text}{dialog.record.questions.length > 1 && ` 외 ${dialog.record.questions.length - 1}개`}</div><div role="radiogroup" aria-label="신고 사유">{archiveReportReasons.map((item) => <label key={item.value} className={`reason ${reason === item.value ? "on" : ""}`}><input className="sr" type="radio" name="archive-report-reason" value={item.value} checked={reason === item.value} onChange={() => setReason(item.value as ArchiveReportReason)} /><span className="dot" aria-hidden="true" /><span><span className="t">{item.title}</span><span className="d">{item.description}</span></span></label>)}</div></>}
        <div className="acts">
          <button
            type="button"
            className="btn danger"
            disabled={
              reporting ||
              deleting ||
              (dialog?.kind === "report" && !reason)
            }
            onClick={async () => {
              if (!dialog || reporting || deleting) return;

              if (dialog.kind === "delete") {
                setDeleting(true);

                try {
                  const success = await model.deleteRecord(
                    dialog.record.id
                  );

                  if (success) {
                    setDialog(null);
                    goList();
                  }
                } finally {
                  setDeleting(false);
                }

                return;
              }

              if (!reason) return;

              setReporting(true);

              try {
                const success = await model.reportRecord(
                  dialog.record.id,
                  reason
                );

                if (success) setDialog(null);
              } finally {
                setReporting(false);
              }
            }}
          >
            {deleting
              ? "삭제 중..."
              : reporting
                ? "신고 중..."
                : dialog?.kind === "delete"
                  ? "삭제하기"
                  : "신고하기"}
          </button>

          <button
            type="button"
            className="btn ghost"
            disabled={reporting || deleting}
            onClick={() => setDialog(null)}
          >
            취소
          </button>
        </div>
      </div></div></DialogContent></Dialog>
      {model.toast && <div className="toast" role="status">{model.toast}</div>}
    </main>
  );
}
