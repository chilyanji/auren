/**
 * First focusable element on every page. Lets keyboard and screen-reader
 * users jump past the announcement bar and navigation (WCAG 2.4.1).
 *
 * Handled in JS rather than a plain href="#main": with client-side
 * routing a hash change is a navigation, and not every browser moves
 * focus to the target. Focusing it directly always works.
 */
export default function SkipLink({ targetId = 'main-content' }) {
  const skip = (e) => {
    e.preventDefault();
    const target = document.getElementById(targetId);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  };

  return (
    <a href={`#${targetId}`} className="skip-link" onClick={skip}>
      Skip to content
    </a>
  );
}
