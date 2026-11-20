import { bannerTextColor, type Banner } from "@/features/banner/contract";

export function TemporaryBanner({ banner }: { banner: Banner }) {
  if (!banner.enabled) return null;
  const contents = banner.scroll ? (
    <span className="temporary-banner-track">
      {[0, 1].map((group) => (
        <span
          className="temporary-banner-group"
          aria-hidden={group === 1 ? true : undefined}
          key={group}
        >
          {Array.from({ length: 8 }, (_, index) => (
            <span
              className="temporary-banner-copy"
              aria-hidden={index > 0 ? true : undefined}
              key={index}
            >
              {banner.text}
            </span>
          ))}
        </span>
      ))}
    </span>
  ) : (
    <span>{banner.text}</span>
  );
  const props = {
    className: `temporary-banner${banner.scroll ? " temporary-banner-scrolling" : ""}`,
    style: {
      backgroundColor: banner.color,
      color: bannerTextColor(banner.color),
    },
  };
  return banner.url ? (
    <a {...props} href={banner.url}>
      {contents}
    </a>
  ) : (
    <div {...props}>{contents}</div>
  );
}
