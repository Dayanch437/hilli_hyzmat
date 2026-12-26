import { useEffect, useState } from "react";

/** Editable copy of server data. It follows the server copy when that changes. */
export function useEditableForm<T extends object>(data: T | undefined) {
  const [form, setForm] = useState<T | null>(data ?? null);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const setField =
    <K extends keyof T>(key: K) =>
    (value: T[K] | ((prev: T[K]) => T[K])) =>
      setForm((prev) =>
        prev
          ? {
              ...prev,
              [key]:
                typeof value === "function"
                  ? (value as (p: T[K]) => T[K])(prev[key])
                  : value,
            }
          : prev
      );

  return { form, setField };
}
