import type { CSSProperties, ReactNode } from 'react';

/**
 * The six social marks a template's footer draws (growth templates mirror F2b, owner 2026-12-13: "everything MUST be
 * mirrored 1:1"). The paths are the reference waitlist page's own, on a 24-unit box, so a mark here is the mark there.
 * `ink` is the mark, `paper` the hole a mark cuts (YouTube's play triangle): on a round badge the mark is white on the
 * badge; without a frame it takes the text colour and the hole takes the page's.
 */
type Mark = (ink: string, paper: string) => ReactNode;

export const SOCIAL_MARKS: Record<string, Mark> = {
  facebook: (ink) => (
    <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21z" fill={ink} />
  ),
  instagram: (ink) => (
    <>
      <rect x="6" y="6" width="12" height="12" rx="3.5" fill="none" stroke={ink} strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.9" fill="none" stroke={ink} strokeWidth="1.8" />
      <circle cx="15.6" cy="8.4" r=".9" fill={ink} />
    </>
  ),
  linkedin: (ink) => (
    <path
      d="M7 10h2.4v7.5H7zM8.2 6.3a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8zM11 10h2.3v1c.4-.7 1.2-1.2 2.4-1.2 2.4 0 2.8 1.6 2.8 3.6v4.1h-2.4v-3.6c0-.9 0-2-1.2-2s-1.5.9-1.5 1.9v3.7H11z"
      fill={ink}
    />
  ),
  x: (ink) => <path d="M6.5 6h3.3l2.6 3.6L15.5 6h1.8l-4.1 4.7L17.7 18h-3.3l-2.8-3.9L8.2 18H6.4l4.4-5z" fill={ink} />,
  website: (ink) => (
    <>
      <circle cx="12" cy="12" r="5.8" fill="none" stroke={ink} strokeWidth="1.6" />
      <path d="M6.2 12h11.6M12 6.2c1.8 2 1.8 9.6 0 11.6M12 6.2c-1.8 2-1.8 9.6 0 11.6" fill="none" stroke={ink} strokeWidth="1.4" />
    </>
  ),
  youtube: (ink, paper) => (
    <>
      <rect x="5.5" y="7.8" width="13" height="8.4" rx="2.4" fill={ink} />
      <path d="M11 10.2v3.6l3-1.8z" fill={paper} />
    </>
  ),
};

interface Props {
  name: string;
  circle: boolean;
  label: string;
  className: string;
  style: CSSProperties;
}

/** One social mark: on a 30px round badge (the reference's size, a 22px mark) or bare at the text size. */
export function SocialMark({ name, circle, label, className, style }: Props) {
  const mark = SOCIAL_MARKS[name];
  if (!mark) return null;

  const named = label !== '' ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true as const };

  if (!circle) {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" className={`inline-block align-middle ${className}`.trim()} style={style} {...named}>
        {mark('currentColor', 'var(--site-bg, #fff)')}
      </svg>
    );
  }

  // The badge's colour: the element's own background when it sets one, else the reference's black.
  const badge = style.backgroundColor ? '' : 'bg-black';

  return (
    <span
      className={`inline-flex h-[30px] w-[30px] items-center justify-center rounded-full align-middle ${badge} ${className}`.trim()}
      style={style}
      {...named}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
        {mark('#fff', style.backgroundColor ?? '#000')}
      </svg>
    </span>
  );
}
