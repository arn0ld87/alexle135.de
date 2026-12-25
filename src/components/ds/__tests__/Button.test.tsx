import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../Button';

describe('Button als deaktivierter Link', () => {
  const setup = () => {
    const onClick = vi.fn();
    const onKeyDown = vi.fn();
    render(
      <Button href="/kontakt/" disabled tabIndex={0} onClick={onClick} onKeyDown={onKeyDown}>
        Kontakt
      </Button>
    );
    return { link: screen.getByRole('link', { name: 'Kontakt' }), onClick, onKeyDown };
  };

  it('bleibt für Screenreader ein deaktivierter Link ohne Ziel', () => {
    const { link } = setup();
    expect(link.getAttribute('aria-disabled')).toBe('true');
    expect(link.hasAttribute('href')).toBe(false);
  });

  it('ist nicht im Tab-Fokus', () => {
    const { link } = setup();
    expect(link.hasAttribute('tabindex')).toBe(false);
    link.focus();
    expect(document.activeElement).not.toBe(link);
  });

  it('löst bei Klick und Enter nichts aus', () => {
    const { link, onClick, onKeyDown } = setup();
    fireEvent.click(link);
    fireEvent.keyDown(link, { key: 'Enter' });
    expect(onClick).not.toHaveBeenCalled();
    expect(onKeyDown).not.toHaveBeenCalled();
  });
});

describe('Button', () => {
  it('ist mit href ein normaler Link und reicht Klicks durch', () => {
    const onClick = vi.fn((e: React.MouseEvent) => e.preventDefault());
    render(
      <Button href="/kontakt/" onClick={onClick}>
        Kontakt
      </Button>
    );
    const link = screen.getByRole('link', { name: 'Kontakt' });
    expect(link.getAttribute('href')).toBe('/kontakt/');
    expect(link.hasAttribute('aria-disabled')).toBe(false);
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('ist ohne href ein Button und deaktiviert nicht klickbar', () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Senden
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Senden' });
    expect(button.hasAttribute('disabled')).toBe(true);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});
