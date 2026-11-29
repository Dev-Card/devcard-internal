import Navbar from '../components/Navbar';
import './LandingPage.css';

const REPO_URL = 'https://github.com/Dev-Card/DevCard';
const RELEASES_URL = 'https://github.com/Dev-Card/devcard-internal/releases';

/** A specimen of the artifact the product makes, not a mock user profile. */
function CardSpecimen() {
  return (
    <div className="specimen" aria-hidden="true">
      <div className="specimen-card">
        <div className="specimen-head">
          <span className="specimen-brand">DevCard</span>
          <span className="specimen-hint">one link</span>
        </div>

        <div className="specimen-rows" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <div className="specimen-platforms">
          {['GitHub', 'LinkedIn', 'X', 'Dev.to'].map((name) => (
            <span className="specimen-chip" key={name}>
              {name}
            </span>
          ))}
        </div>

        <div className="specimen-foot">
          <span className="specimen-handle">/your-handle</span>
          <span className="specimen-qr" />
        </div>
      </div>
    </div>
  );
}

const steps = [
  {
    number: '01',
    title: 'Build your card',
    body: 'Pick the links that matter and arrange them. Keep one card for work, another for the community, and promote whichever fits the room.',
  },
  {
    number: '02',
    title: 'Share it',
    body: 'A QR code, an NFC tag, or a plain link. It opens in a browser, so nobody needs to install anything to read it.',
  },
  {
    number: '03',
    title: 'Find your next event',
    body: 'Hackathons and conferences on one map, with prize pools, team sizes, deadlines, tickets, and CFP links.',
  },
];

export default function LandingPage() {
  return (
    <>
      <Navbar />
      <main className="landing" id="landing-main">
        <section className="hero" id="hero-section">
          <div className="hero-copy">
            <h1>
              One link.
              <br />
              Every profile.
            </h1>
            <p className="hero-lede">
              A developer&rsquo;s GitHub, writing, and work on a single page.
              Share it with a QR code, a tap, or a link &mdash; it opens in any
              browser.
            </p>
            <div className="hero-actions">
              <a
                className="btn-primary"
                href={RELEASES_URL}
                id="cta-get-started"
              >
                Get the app
              </a>
              <a
                className="btn-secondary"
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                id="cta-github"
              >
                View on GitHub
              </a>
            </div>
          </div>

          <CardSpecimen />
        </section>

        <section className="steps" id="how-it-works" aria-labelledby="steps-title">
          <h2 className="section-title" id="steps-title">
            How it works
          </h2>
          <ol className="step-list">
            {steps.map((step) => (
              <li className="step" key={step.number}>
                <span className="step-number">{step.number}</span>
                <div className="step-body">
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="community" id="community-section">
          <p className="community-line">Open source, built in public.</p>
          <nav className="community-links" aria-label="Community links">
            <a
              href="https://discord.gg/R5AmTHgnm"
              target="_blank"
              rel="noopener noreferrer"
              className="community-link"
            >
              Join our Discord
            </a>
            <a
              href="https://github.com/Dev-Card/DevCard/blob/main/CONTRIBUTING.md"
              target="_blank"
              rel="noopener noreferrer"
              className="community-link"
            >
              Developer Guide
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="community-link"
            >
              Star the Repo
            </a>
          </nav>
        </section>

        <footer className="landing-footer" id="landing-footer">
          <p>
            Built by the{' '}
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-link"
            >
              DevCard community
            </a>
          </p>
        </footer>
      </main>
    </>
  );
}
