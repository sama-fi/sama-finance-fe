import { LOGO_MARK, LOGO_WORD } from "@/components/brand/logo-svg.generated";

/** SAMA wordmark. Its text follows `currentColor`; the red mark is fixed. */
export function LogoWord({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox={LOGO_WORD.viewBox}
      role="img"
      aria-label="SAMA"
      dangerouslySetInnerHTML={{ __html: LOGO_WORD.inner }}
    />
  );
}

/** The "S" mark alone, for the collapsed sidebar and phone top bar. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox={LOGO_MARK.viewBox}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: LOGO_MARK.inner }}
    />
  );
}
