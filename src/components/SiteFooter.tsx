import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { navigation, site } from "@/content/site";
import { cacheLife } from "next/cache";

export async function SiteFooter() {
  "use cache";
  cacheLife("days");
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <Link href="/" className="wordmark footer-brand">
            <Image
              src="/images/choir-mark.png"
              alt=""
              width={39}
              height={57}
              className="brand-mark"
            />
            <span>
              Chalmers
              <br />
              Sångkör
            </span>
          </Link>
          <p>
            Tre körer.
            <br />
            En gemenskap sedan 1870.
          </p>
        </div>
        <div className="footer-grid">
          <div>
            <h2>Hitta hit</h2>
            <address>
              Teknologgården 2<br />
              412 58 Göteborg
            </address>
          </div>
          <div>
            <h2>Säg hej</h2>
            <a href={`mailto:${site.email}`}>{site.email}</a>
            <a href={`mailto:${site.technicalEmail}`} className="footer-small">
              Kontakta webbansvarig
            </a>
          </div>
          <div>
            <h2>Upptäck</h2>
            {navigation.map((item) => (
              <Link key={item.href} href={item.href}>
                {item.label}
              </Link>
            ))}
          </div>
          <div>
            <h2>Följ sången</h2>
            <a href={site.instagram}>
              Instagram
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <a href={site.facebook}>
              Facebook
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <a href={site.tiktok}>
              TikTok
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Chalmers Sångkör</span>
          <span className="footer-partner">
            I samarbete med{" "}
            <Image
              src="/images/sensus.png"
              alt="Sensus"
              width={110}
              height={22}
            />
          </span>
          <span
            className="choir-dots"
            role="img"
            aria-label="Manskören grön, Damkören gul, Kammarkören blå"
          >
            <i />
            <i />
            <i />
          </span>
        </div>
      </div>
    </footer>
  );
}
