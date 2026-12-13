import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  href: string;
  children: React.ReactNode;
  secondary?: boolean;
  className?: string;
  external?: boolean;
  direction?: "forward" | "back";
  analyticsEvent?: "recruitment_link_clicked" | "booking_email_clicked";
  analyticsKind?: string;
};

export function ActionLink({
  href,
  children,
  secondary,
  className,
  external,
  direction,
  analyticsEvent,
  analyticsKind,
}: Props) {
  const classes = cn(
    buttonVariants({ variant: secondary ? "outline" : "default", size: "lg" }),
    "action-link",
    className,
  );
  const content = (
    <>
      {children}
      <ArrowUpRight size={18} aria-hidden="true" />
    </>
  );
  return external || href.startsWith("mailto:") ? (
    <a
      href={href}
      className={classes}
      data-analytics-event={analyticsEvent}
      data-analytics-kind={analyticsKind}
    >
      {content}
    </a>
  ) : (
    <Link
      href={href}
      prefetch={true}
      className={classes}
      transitionTypes={direction ? [`nav-${direction}`] : undefined}
    >
      {content}
    </Link>
  );
}
