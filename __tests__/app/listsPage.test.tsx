import React from 'react';
import { act, fireEvent, render as renderPage, screen } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import ListsPage from '@/app/lists/page';
import { createTestClient, withClient } from '../helpers/queryWrapper';

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (text: string) => text }) }));
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: null }) }));
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'anon' }));
jest.mock('@/hooks/usePageTitle', () => ({ usePageTitle: () => undefined }));
jest.mock('@/components/ui/RestaurantManagement/ListCard', () => ({
  __esModule: true,
  default: ({ list }: { list: { name: string } }) => <article>{list.name}</article>,
}));
jest.mock('motion/react', () => ({
  m: { div: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
}));

let client: QueryClient;
const render = (page: React.ReactElement) => renderPage(page, { wrapper: withClient(client) });

const respond = (body: unknown, ok = true) => {
  global.fetch = jest.fn().mockResolvedValue({ ok, json: async () => body }) as unknown as typeof fetch;
};

describe('ListsPage', () => {
  beforeEach(() => {
    client = createTestClient();
    window.history.replaceState(null, '', '/lists');
  });

  it('shows the newest lists first', async () => {
    respond({
      lists: [
        { id: '1', name: 'Middle', created_at: '2026-02-01T10:00:00+00:00' },
        { id: '2', name: 'Oldest', created_at: '2025-12-31T23:59:59+00:00' },
        { id: '3', name: 'Newest', created_at: '2026-02-01T10:00:00.5+00:00' },
      ],
    });
    render(<ListsPage />);
    const cards = await screen.findAllByRole('article');
    expect(cards.map((card) => card.textContent)).toEqual(['Newest', 'Middle', 'Oldest']);
  });

  it('replaces the skeleton with an error when the request fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    respond({}, false);
    const { container } = render(<ListsPage />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
  });

  it("restores the tag and the order from the address", async () => {
    window.history.replaceState(null, "", "/lists?tag=porto&sort=name");
    respond({
      lists: [
        { id: "1", name: "Zeta", created_at: "2026-03-01", tags: ["porto"] },
        { id: "2", name: "Alfa", created_at: "2026-01-01", tags: ["porto"] },
        { id: "3", name: "Beta", created_at: "2026-02-01", tags: ["braga"] },
      ],
    });
    render(<ListsPage />);
    const names = (cards: HTMLElement[]) => cards.map((card) => card.textContent);
    expect(names(await screen.findAllByRole("article"))).toEqual(["Alfa", "Zeta"]);
    fireEvent.click(screen.getAllByRole("button", { name: /#porto/ })[0]);
    expect(window.location.search).toBe("?sort=name");
  });

  it("ignores a tag that no list has", async () => {
    window.history.replaceState(null, "", "/lists?tag=gone");
    respond({ lists: [{ id: "1", name: "Only", created_at: "2026-03-01", tags: ["porto"] }] });
    render(<ListsPage />);
    expect(await screen.findAllByRole("article")).toHaveLength(1);
  });

  it("shows the lists already seen at once, without a request or an entrance", async () => {
    respond({ lists: [{ id: "1", name: "Only", created_at: "2026-03-01" }] });
    const first = render(<ListsPage />);
    await screen.findByRole("article");
    expect(first.container.querySelector(".reveal")).not.toBeNull();
    first.unmount();

    const second = render(<ListsPage />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(second.container.querySelector(".reveal")).toBeNull();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it("paints the lists that were on screen first when coming back", async () => {
    const nativeObserver = window.IntersectionObserver;
    const watchers: { notify: IntersectionObserverCallback; targets: Element[] }[] = [];
    window.IntersectionObserver = class {
      private readonly targets: Element[] = [];
      constructor(notify: IntersectionObserverCallback) {
        watchers.push({ notify, targets: this.targets });
      }
      observe(target: Element) {
        this.targets.push(target);
      }
      disconnect() {}
    } as unknown as typeof IntersectionObserver;
    Object.assign(window, { navigation: { currentEntry: { key: "lists" } } });
    const frames: FrameRequestCallback[] = [];
    const request = jest.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => frames.push(callback));

    respond({ lists: ["1", "2", "3"].map((id) => ({ id, name: `List ${id}`, created_at: "2026-03-01" })) });
    const first = render(<ListsPage />);
    await screen.findAllByRole("article");
    const grid = watchers.find(({ targets }) => targets.length === 3);
    act(() => grid?.notify(
      grid.targets.map((target, index) => ({ target, isIntersecting: index === 1, boundingClientRect: { height: 300 } })) as IntersectionObserverEntry[],
      {} as IntersectionObserver,
    ));
    first.unmount();
    frames.length = 0;

    render(<ListsPage />);
    const shown = screen.getAllByRole("article");
    expect(shown.map((card) => card.textContent)).toEqual(["List 2"]);
    const slots = [...(shown[0].parentElement?.parentElement?.children ?? [])] as HTMLElement[];
    expect(slots.map((slot) => slot.style.height)).toEqual(["300px", "", "300px"]);

    act(() => frames.forEach((frame) => frame(0)));
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(slots.map((slot) => slot.style.height)).toEqual(["", "", ""]);

    request.mockRestore();
    window.IntersectionObserver = nativeObserver;
    delete (window as { navigation?: unknown }).navigation;
  });
});
