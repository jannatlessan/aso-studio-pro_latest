import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/**
 * Link to a game card target. Entries marked `static` in src/data/games.json are hand-written pages
 * under public/games/<slug>/ (no React route), so they need a full page load (<a href>) instead of
 * client-side routing, which would render the NotFound page.
 */
export default function GameLink({ game, className, children }: { game: { path: string; static?: boolean }; className?: string; children: ReactNode }) {
  if (game.static) return <a href={game.path} className={className}>{children}</a>;
  return <Link to={game.path} className={className}>{children}</Link>;
}
