import { useId } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Heart } from "lucide-react";
import useMyArchiveQuestions from "@/hooks/useMyArchiveQuestions";

export default function MyQuestionsSection() {
  const titleId = useId();
  const likedTitleId = useId();

  const {
    myArchives,
    likedQuestions,
    totalQuestions,
    totalLiked,
    myLoading,
    likedLoading,
    myError,
    likedError,
    retry,
  } = useMyArchiveQuestions();

  return (
    <>
      <section
        className="member-questions-section my-12"
        aria-labelledby={titleId}
      >
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
          <h2
            id={titleId}
            className="text-[16px] font-bold tracking-[-0.01em] text-[#0A0A0A]"
          >
            내가 등록한 질문{" "}
            {!myLoading && !myError && (
              <span className="member-question-count">
                {totalQuestions}개
              </span>
            )}
          </h2>

          <Link
            to="/archive"
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[#78716C] hover:text-black"
          >
            기출 질문 보기
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <p className="mb-4 text-[12.5px] leading-6 text-[#8A857D]">
          다른 지원자가 하트로 저장한 수를 볼 수 있어요.
        </p>

        {myLoading ? (
          <div className="member-empty-state" role="status">
            <p>등록한 질문을 불러오고 있어요.</p>
          </div>
        ) : myError ? (
          <div className="member-empty-state" role="alert">
            <p>등록한 질문을 불러오지 못했어요.</p>
            <button
              type="button"
              className="member-button"
              onClick={retry}
            >
              다시 시도
            </button>
          </div>
        ) : myArchives.length ? (
          <div className="member-question-list">
            {myArchives.map((record) => (
              <Link
                key={record.archiveId}
                to={`/archive?record=${record.archiveId}`}
                className="member-question-card"
              >
                <div className="member-question-header">
                  <div className="member-question-meta">
                    <strong>{record.company.name}</strong>

                    {record.format === "PT" && (
                      <span className="member-question-badge is-pt">
                        PT 면접
                      </span>
                    )}

                    <span className="member-question-badge">
                      {record.stage === "TECHNICAL"
                        ? "기술"
                        : "인성"}
                    </span>

                    <span className="member-question-badge is-owner">
                      내 면접
                    </span>

                    {record.status === "HIDDEN" && (
                      <span className="member-question-badge">
                        숨김 처리
                      </span>
                    )}
                  </div>

                  <span className="member-question-date">
                    <time dateTime={record.interviewedOn}>
                      {record.interviewedOn
                        .slice(0, 7)
                        .replaceAll("-", ".")}
                    </time>

                    <ArrowUpRight
                      size={15}
                      aria-hidden="true"
                    />
                  </span>
                </div>

                <p className="member-question-caption">
                  받은 질문 {record.questions.length}개
                </p>

                <ol className="member-question-items">
                  {record.questions.map((question, index) => (
                    <li key={question.questionId}>
                      <span
                        className="member-question-number"
                        aria-hidden="true"
                      >
                        {index + 1}
                      </span>

                      <span className="member-question-text">
                        {question.content}
                      </span>

                      <span className="member-question-likes">
                        <Heart size={17} aria-hidden="true" />
                        <span className="sr-only">하트 </span>
                        <span>{question.likeCount}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </Link>
            ))}
          </div>
        ) : (
          <div className="member-empty-state">
            <p>아직 등록한 질문이 없어요.</p>

            <p className="member-empty-caption">
              직접 받은 질문을 공유하면 이곳에서 다시 볼 수 있어요.
            </p>

            <Link
              to="/archive?view=new"
              className="member-button member-button--primary member-question-create"
            >
              질문 등록하기
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      <section
        className="member-questions-section my-12"
        aria-labelledby={likedTitleId}
      >
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
          <h2
            id={likedTitleId}
            className="text-[16px] font-bold tracking-[-0.01em] text-[#0A0A0A]"
          >
            좋아요한 질문{" "}
            {!likedLoading && !likedError && (
              <span className="member-question-count">
                {totalLiked}개
              </span>
            )}
          </h2>

          <Link
            to="/archive"
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[#78716C] hover:text-black"
          >
            기출 질문 보기
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <p className="mb-4 text-[12.5px] leading-6 text-[#8A857D]">
          하트로 저장한 질문을 면접 전에 다시 확인해 보세요.
        </p>

        {likedLoading ? (
          <div className="member-empty-state" role="status">
            <p>좋아요한 질문을 불러오고 있어요.</p>
          </div>
        ) : likedError ? (
          <div className="member-empty-state" role="alert">
            <p>좋아요한 질문을 불러오지 못했어요.</p>
            <button
              type="button"
              className="member-button"
              onClick={retry}
            >
              다시 시도
            </button>
          </div>
        ) : likedQuestions.length ? (
          <div className="member-question-list">
            {likedQuestions.map((question) => (
              <Link
                key={question.questionId}
                to={`/archive?record=${question.archiveId}`}
                className="member-question-card"
              >
                <div className="member-question-header">
                  <div className="member-question-meta">
                    <strong>{question.company.name}</strong>

                    {question.format === "PT" && (
                      <span className="member-question-badge is-pt">
                        PT 면접
                      </span>
                    )}

                    <span className="member-question-badge">
                      {question.stage === "TECHNICAL"
                        ? "기술"
                        : "인성"}
                    </span>

                    {question.jobRole && (
                      <span className="member-question-badge">
                        {question.jobRole}
                      </span>
                    )}
                  </div>

                  <span className="member-question-date">
                    <time dateTime={question.interviewedOn}>
                      {question.interviewedOn
                        .slice(0, 7)
                        .replaceAll("-", ".")}
                    </time>

                    <ArrowUpRight
                      size={15}
                      aria-hidden="true"
                    />
                  </span>
                </div>

                <ol className="member-question-items">
                  <li>
                    <span className="member-question-text">
                      {question.content}
                    </span>

                    <span className="member-question-likes">
                      <Heart
                        size={17}
                        fill="currentColor"
                        className="text-rose-500"
                        aria-hidden="true"
                      />
                      <span className="sr-only">하트 </span>
                      <span>{question.likeCount}</span>
                    </span>
                  </li>
                </ol>
              </Link>
            ))}
          </div>
        ) : (
          <div className="member-empty-state">
            <p>아직 좋아요한 질문이 없어요.</p>

            <p className="member-empty-caption">
              마음에 드는 기출 질문을 하트로 저장해 보세요.
            </p>

            <Link
              to="/archive"
              className="member-button member-button--primary member-question-create"
            >
              기출 질문 보기
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>
    </>
  );
}