import { useEffect } from "react";
import { useArchivePreviewStore } from "@/store/useArchivePreviewStore";
import { useAuthStore } from "@/store/authStore";

export default function useArchivePreview() {
  const model = useArchivePreviewStore();

  const loadCompanies = useArchivePreviewStore(
    (state) => state.loadCompanies
  );

  const sessionVersion = useAuthStore(
    (state) => state.sessionVersion
  );

  useEffect(() => {
    void loadCompanies();
  }, [loadCompanies, sessionVersion]);

  return {
    ...model,
    remainingQuestions: Math.max(
      0,
      20 - model.addedCount
    ),
  };
}