import { ArrowUpRight } from "lucide-react";
import StarBorder from "@/components/react-bits/StarBorder/StarBorder";

export function TicketLink({
  href,
  light = false,
  slug,
  placement,
}: {
  href: string;
  light?: boolean;
  slug: string;
  placement: "list" | "detail";
}) {
  return (
    <StarBorder
      as="a"
      href={href}
      data-analytics-event="ticket_link_clicked"
      data-analytics-slug={slug}
      data-analytics-placement={placement}
      className="ticket-link action-link"
      theme={light ? "light" : "dark"}
      backgroundColor={light ? "#fff" : "#000"}
      textColor={light ? "#000" : "#fff"}
      borderColor={light ? "#777" : "#777"}
      color={light ? "#8a6200" : "#f5cf49"}
      trailColor={light ? "#b78300" : "#f5cf49"}
      radius={999}
      thickness={2}
      glow={0.8}
      duration={4}
    >
      Köp biljetter <ArrowUpRight size={18} aria-hidden="true" />
    </StarBorder>
  );
}
