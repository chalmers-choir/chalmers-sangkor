import Link from "next/link";

export function PageIntro({
  title,
  description,
  label,
  children,
}: {
  title: string;
  description: string;
  label: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="page-intro">
      <div className="container">
        <div className="breadcrumbs">
          <Link href="/" transitionTypes={["nav-back"]}>
            Startsida
          </Link>
          <span aria-hidden="true">/</span>
          <span>{label}</span>
        </div>
        <h1>{title}</h1>
        <p>{description}</p>
        {children}
      </div>
    </section>
  );
}
