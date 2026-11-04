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
};

export function ActionLink({
  href,
  children,
  secondary,
  className,
  external,
  direction,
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
    <a href={href} className={classes}>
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
