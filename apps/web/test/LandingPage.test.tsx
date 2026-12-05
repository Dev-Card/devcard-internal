import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import { ThemeProvider } from '../src/lib/theme';
import { AuthProvider } from '../src/lib/auth';
import LandingPage from '../src/pages/LandingPage';

describe('LandingPage', () => {
  const renderWithRouter = (ui: React.ReactElement) => {
    return render(
      <BrowserRouter>
        <ThemeProvider>
          <AuthProvider>{ui}</AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    );
  };

  it('renders the hero headline', () => {
    renderWithRouter(<LandingPage />);
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.textContent).toContain('One link.');
    expect(heading.textContent).toContain('Every profile.');
    expect(
      screen.getByText(/A developer.s GitHub, writing, and work/i)
    ).toBeInTheDocument();
  });

  it('links the primary action to the app releases', () => {
    renderWithRouter(<LandingPage />);
    const appLink = screen.getByRole('link', { name: /Get the app/i });
    expect(appLink).toHaveAttribute(
      'href',
      'https://github.com/Dev-Card/devcard-internal/releases'
    );
  });

  it('renders github link in hero', () => {
    renderWithRouter(<LandingPage />);
    const githubLink = screen.getByRole('link', { name: /View on GitHub/i });
    expect(githubLink).toHaveAttribute('href', 'https://github.com/Dev-Card/DevCard');
  });

  it('renders community links correctly', () => {
    renderWithRouter(<LandingPage />);

    const discordLink = screen.getByText(/Join our Discord/i);
    expect(discordLink).toHaveAttribute('href', 'https://discord.gg/R5AmTHgnm');

    const guideLink = screen.getByText(/Developer Guide/i);
    expect(guideLink).toHaveAttribute('href', 'https://github.com/Dev-Card/DevCard/blob/main/CONTRIBUTING.md');

    const starRepoLink = screen.getByText(/Star the Repo/i);
    expect(starRepoLink).toHaveAttribute('href', 'https://github.com/Dev-Card/DevCard');
  });

  it('renders the three how-it-works steps', () => {
    renderWithRouter(<LandingPage />);
    expect(screen.getByText('Build your card')).toBeInTheDocument();
    expect(screen.getByText('Share it')).toBeInTheDocument();
    expect(screen.getByText('Find your next event')).toBeInTheDocument();
  });
});
