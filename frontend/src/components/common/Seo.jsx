import { useSeo } from '../../hooks/useSeo.js';

/**
 * Component form of useSeo(), for places where JSX reads better than a
 * hook call (layouts, the shared content-page shell). Renders nothing.
 */
export default function Seo(props) {
  useSeo(props);
  return null;
}
