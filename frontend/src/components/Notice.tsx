interface Props {
  tone: "success" | "error";
  children: string;
}

/** Inline message: success is announced politely (status), errors assertively (alert). */
export function Notice({ tone, children }: Props) {
  const styles = tone === "success" ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger";
  return (
    <p role={tone === "success" ? "status" : "alert"} className={`rounded-lg px-4 py-3 font-medium ${styles}`}>
      {children}
    </p>
  );
}
