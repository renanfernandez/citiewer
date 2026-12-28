import { useEffect, useState } from "react";
import type { BusinessDataset } from "../city/businesses";

export function useBusinesses() {
  const [data, setData] = useState<BusinessDataset | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    fetch("/data/businesses.json", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Dados indisponíveis");
        return response.json() as Promise<BusinessDataset>;
      })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((reason) => {
        if (reason.name !== "AbortError")
          setError("Não foi possível carregar os comércios e serviços.");
      });
    return () => controller.abort();
  }, [attempt]);
  return { data, error, retry: () => setAttempt((value) => value + 1) };
}
