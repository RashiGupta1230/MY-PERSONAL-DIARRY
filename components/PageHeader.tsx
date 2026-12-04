interface PageHeaderProps {
  title: string;
  subtitle?: string;
}

export function PageHeader({ title, subtitle }: PageHeaderProps) {
  return (
    <header className="mb-8">
      <h1
        className="m-0 text-[36px] font-normal leading-tight"
        style={{ color: "var(--ink)" }}
      >
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-1 mb-0 text-[16px]" style={{ color: "var(--muted)" }}>
          {subtitle}
        </p>
      ) : null}
    </header>
  );
}
