import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { LanguageProvider, useLanguage } from '../context/LanguageContext';

function TestConsumer() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="translated-nav">{t('nav.text')}</span>
      <span data-testid="translated-unknown">{t('unknown.sample.key')}</span>
      <button data-testid="btn-ro" onClick={() => setLanguage('ro')}>RO</button>
      <button data-testid="btn-en" onClick={() => setLanguage('en')}>EN</button>
    </div>
  );
}

describe('LanguageContext', () => {
  it('defaults to English and returns English translations', () => {
    render(
      <LanguageProvider>
        <TestConsumer />
      </LanguageProvider>
    );

    expect(screen.getByTestId('lang').textContent).toBe('en');
    expect(screen.getByTestId('translated-nav').textContent).toBe('Write / Paste text');
    expect(screen.getByTestId('translated-unknown').textContent).toBe('unknown.sample.key');
  });

  it('switches to Romanian and returns Romanian translation', () => {
    render(
      <LanguageProvider>
        <TestConsumer />
      </LanguageProvider>
    );

    act(() => {
      screen.getByTestId('btn-ro').click();
    });

    expect(screen.getByTestId('lang').textContent).toBe('ro');
    expect(screen.getByTestId('translated-nav').textContent).toBe('Scrie / Lipește text');
  });
});
