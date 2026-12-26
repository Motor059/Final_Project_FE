import { useEffect, useState } from "react";
import { archiveApi } from "@/api/archiveApi";
import type {
  MyArchiveItem,
  LikedQuestionItem,
} from "@/api/archiveApi";
import { useAuthStore } from "@/store/authStore";

export default function useMyArchiveQuestions() {
  const sessionVersion = useAuthStore(
    (state) => state.sessionVersion
  );

  const [myArchives, setMyArchives] = useState<
    MyArchiveItem[]
  >([]);

  const [likedQuestions, setLikedQuestions] = useState<
    LikedQuestionItem[]
  >([]);

  const [totalQuestions, setTotalQuestions] = useState(0);
  const [totalLiked, setTotalLiked] = useState(0);

  const [myLoading, setMyLoading] = useState(true);
  const [likedLoading, setLikedLoading] = useState(true);

  const [myError, setMyError] = useState(false);
  const [likedError, setLikedError] = useState(false);

  const [retryVersion, setRetryVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    setMyArchives([]);
    setLikedQuestions([]);
    setTotalQuestions(0);
    setTotalLiked(0);

    setMyLoading(true);
    setLikedLoading(true);
    setMyError(false);
    setLikedError(false);

    const loadMyArchives = async () => {
      try {
        const items: MyArchiveItem[] = [];
        const seenCursors = new Set<string>();
        let cursor: string | undefined;
        let total = 0;

        while (true) {
          const result = await archiveApi.getMyArchives(
            { cursor, size: 20 },
            signal
          );

          if (signal.aborted) return;

          items.push(...result.archives);
          total = result.totalQuestions;

          if (!result.hasNext) break;

          if (
            !result.nextCursor ||
            seenCursors.has(result.nextCursor)
          ) {
            throw new Error("내 면접 목록 페이지네이션 오류");
          }

          seenCursors.add(result.nextCursor);
          cursor = result.nextCursor;
        }

        setMyArchives(
          Array.from(
            new Map(
              items.map((item) => [item.archiveId, item])
            ).values()
          )
        );

        setTotalQuestions(total);
      } catch (error) {
        if (signal.aborted) return;

        console.error("내 면접 기록 조회 실패:", error);
        setMyError(true);
      } finally {
        if (!signal.aborted) setMyLoading(false);
      }
    };

    const loadLikedQuestions = async () => {
      try {
        const items: LikedQuestionItem[] = [];
        const seenCursors = new Set<string>();
        let cursor: string | undefined;
        let total = 0;

        while (true) {
          const result = await archiveApi.getLikedQuestions(
            { cursor, size: 20 },
            signal
          );

          if (signal.aborted) return;

          items.push(...result.questions);
          total = result.totalCount;

          if (!result.hasNext) break;

          if (
            !result.nextCursor ||
            seenCursors.has(result.nextCursor)
          ) {
            throw new Error("좋아요 목록 페이지네이션 오류");
          }

          seenCursors.add(result.nextCursor);
          cursor = result.nextCursor;
        }

        setLikedQuestions(
          Array.from(
            new Map(
              items.map((item) => [item.questionId, item])
            ).values()
          )
        );

        setTotalLiked(total);
      } catch (error) {
        if (signal.aborted) return;

        console.error("좋아요한 질문 조회 실패:", error);
        setLikedError(true);
      } finally {
        if (!signal.aborted) setLikedLoading(false);
      }
    };

    void loadMyArchives();
    void loadLikedQuestions();

    return () => controller.abort();
  }, [sessionVersion, retryVersion]);

  return {
    myArchives,
    likedQuestions,
    totalQuestions,
    totalLiked,
    myLoading,
    likedLoading,
    myError,
    likedError,
    retry: () => setRetryVersion((value) => value + 1),
  };
}