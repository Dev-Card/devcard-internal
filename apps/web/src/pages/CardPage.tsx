import { useEffect, useState, type CSSProperties } from 'react';
import { useParams, Link } from 'react-router-dom';
import type { PublicCard } from '../shared';
import { apiFetch } from '../lib/api';
import './CardPage.css';

function getPlatformColor(platform: string): string {
  const colors: Record<string, string> = {
    github: '#181717', linkedin: '#0A66C2', twitter: '#000000',
    instagram: '#E4405F', youtube: '#FF0000', devto: '#0A0A0A',
    hashnode: '#2962FF', gitlab: '#FC6D26', devfolio: '#3770FF',
    npm: '#CB3837', medium: '#000000', leetcode: '#FFA116',
    hackerrank: '#00EA64', discord: '#5865F2', telegram: '#26A5E4',
    email: '#EA4335', portfolio: '#6366F1', custom: '#8B5CF6',
  };
  return colors[platform.toLowerCase()] || '#6366F1';
}

/** Picks black or white text for a given background, so avatar initials stay legible. */
function readableInk(hex: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return '#0B0D0F';
  const value = parseInt(match[1], 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#0B0D0F' : '#FFFFFF';
}

export default function CardPage() {
  const { id } = useParams<{ id: string }>();
  const [card, setCard] = useState<PublicCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiFetch<PublicCard>(`/api/u/card/${id}`)
      .then((data) => {
        setCard(data);
        setError(null);
      })
      .catch(() => {
        setCard(null);
        setError('Card not found');
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (card) {
      document.title = `${card.title} | ${card.owner.displayName}`;
    } else if (error) {
      document.title = 'Card not found | DevCard';
    }
  }, [card, error]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be blocked; the link stays selectable in the URL bar.
    }
  }

  async function shareCard() {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: card ? `${card.title} | ${card.owner.displayName}` : 'DevCard',
          url: window.location.href,
        });
        return;
      } catch {
        return;
      }
    }
    await copyLink();
  }

  if (loading) {
    return (
      <main className="profile-page">
        <div className="profile-shell">
          <div className="id-card id-card--loading" aria-hidden="true">
            <div className="skeleton skeleton-line skeleton-line--short" />
            <div className="skeleton skeleton-avatar" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line skeleton-line--short" />
          </div>
          <div className="profile-detail" aria-hidden="true">
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line" />
          </div>
        </div>
        <span className="sr-only">Loading card</span>
      </main>
    );
  }

  if (error || !card) {
    return (
      <main className="profile-page">
        <div className="profile-error">
          <h1>Card not found</h1>
          <p>This card doesn&rsquo;t exist or has been removed.</p>
          <Link to="/" className="btn-primary">
            Go to DevCard
          </Link>
        </div>
      </main>
    );
  }

  const accent = card.owner.accentColor || 'var(--accent)';
  const role = card.owner.role || 'Developer';
  const handle = card.owner.username;

  return (
    <main className="profile-page">
      <div className="profile-shell">
        <aside className="profile-identity">
          <div
            className="id-card"
            id="devcard-card"
            style={{ '--owner-accent': accent } as CSSProperties}
          >
            <div className="id-head">
              <span className="id-brand">DevCard</span>
              <span className="id-title">{card.title}</span>
            </div>

            <div className="id-person">
              {card.owner.avatarUrl ? (
                <img
                  src={card.owner.avatarUrl}
                  alt=""
                  className="id-avatar"
                />
              ) : (
                <div
                  className="id-avatar id-avatar--empty"
                  style={{
                    background: card.owner.accentColor || undefined,
                    color: card.owner.accentColor
                      ? readableInk(card.owner.accentColor)
                      : undefined,
                  }}
                >
                  {card.owner.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="id-names">
                <p className="id-name">{card.owner.displayName}</p>
                <p className="id-role">
                  {role}
                  {card.owner.company ? ` at ${card.owner.company}` : ''}
                </p>
                {card.owner.pronouns && (
                  <p className="id-pronouns">{card.owner.pronouns}</p>
                )}
              </div>
            </div>

            <div className="id-foot">
              {handle ? <span className="id-handle">/{handle}</span> : <span />}
              <span className="id-mark" aria-hidden="true" />
            </div>
          </div>

          <div className="id-actions">
            <button type="button" className="btn-primary" onClick={copyLink}>
              {copied ? 'Link copied' : 'Copy link'}
            </button>
            <button type="button" className="btn-secondary" onClick={shareCard}>
              Share
            </button>
          </div>
        </aside>

        <section className="profile-detail" id="card-links">
          <h1 className="sr-only">
            {card.owner.displayName} on DevCard
          </h1>

          {card.owner.bio && <p className="profile-bio">{card.owner.bio}</p>}

          <h2>Links</h2>
          {card.links.length === 0 ? (
            <p className="profile-empty">
              No links on this card yet. Ask {card.owner.displayName} to add one.
            </p>
          ) : (
            <ul className="link-list">
              {card.links.map((link) => (
                <li key={link.id}>
                  <a
                    className="link-row"
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={
                      {
                        '--brand-color': getPlatformColor(link.platform),
                      } as CSSProperties
                    }
                    id={`platform-tile-${link.platform}`}
                  >
                    <span className="link-badge" aria-hidden="true">
                      {link.platform.charAt(0).toUpperCase()}
                    </span>
                    <span className="link-text">
                      <span className="link-platform">{link.platform}</span>
                      {link.username && (
                        <span className="link-username">@{link.username}</span>
                      )}
                    </span>
                    <span className="link-arrow" aria-hidden="true">
                      &#8599;
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          <footer className="profile-footer">
            <Link to="/">DevCard</Link>
            <span aria-hidden="true"> &middot; </span>
            One link, every profile.
          </footer>
        </section>
      </div>
    </main>
  );
}
