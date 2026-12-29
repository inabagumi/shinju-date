import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionToastProvider } from "@/components/action-toast";

import {
  restoreAction,
  softDeleteAction,
  toggleVisibilityAction,
} from "../_actions";
import type { Video } from "../_lib/get-videos";
import type { VideoSort } from "../_lib/video-sort";
import VideoList from "./video-list";

vi.mock(import("../_actions"), () => ({
  restoreAction: vi.fn<typeof restoreAction>(),
  softDeleteAction: vi.fn<typeof softDeleteAction>(),
  toggleVisibilityAction: vi.fn<typeof toggleVisibilityAction>(),
}));

interface WrapperProps {
  children: ReactNode;
}

const Wrapper = ({ children }: WrapperProps) => (
  <ActionToastProvider>{children}</ActionToastProvider>
);

const DEFAULT_SORT: VideoSort = { field: "updated_at", order: "desc" };

interface TestVideoListProps {
  videos: Video[];
  sort?: VideoSort | undefined;
  searchParams?: string | undefined;
}

/** 既定の並べ替えで、絞り込みのない一覧を描く */
const TestVideoList = ({
  videos,
  sort = DEFAULT_SORT,
  searchParams = "",
}: TestVideoListProps) => (
  <VideoList searchParams={searchParams} sort={sort} videos={videos} />
);

const createVideo = (overrides: Partial<Video> = {}): Video => ({
  clicks: 0,
  deleted_at: null,
  duration: "PT1H2M3S",
  id: "00000000-0000-4000-8000-000000000001",
  platform: "youtube",
  published_at: "2025-01-01T00:00:00Z",
  status: "ENDED",
  talent: { id: "00000000-0000-4000-8000-000000000002", name: "Talent A" },
  thumbnail: null,
  title: "Test Video",
  twitch_video: null,
  updated_at: "2025-01-02T00:00:00Z",
  video_kind: "standard",
  visible: true,
  youtube_video: { youtube_video_id: "abcdefghijk" },
  ...overrides,
});

const renderWithToast = () => {
  render(
    <ActionToastProvider>
      <TestVideoList videos={[createVideo()]} />
    </ActionToastProvider>
  );
};

const toggleSelectedVideos = () => {
  fireEvent.click(screen.getByLabelText("「Test Video」を選択"));
  fireEvent.click(
    screen.getByRole("button", { name: "表示/非表示を切り替え" })
  );
  fireEvent.click(screen.getByRole("button", { name: "切り替える" }));
};

const select = (title: string) => {
  fireEvent.click(screen.getByLabelText(`「${title}」を選択`));
};

const confirmDelete = () => {
  fireEvent.change(screen.getByLabelText(/「DELETE」と入力してください/u), {
    target: { value: "DELETE" },
  });
  fireEvent.click(screen.getByRole("button", { name: "削除する" }));
};

const getDateHeader = () =>
  screen.getByRole("columnheader", { name: /公開日時/u });

// メニューはポインターを押したときかキーで開くため、Enter で開く
const openMenu = () => {
  fireEvent.keyDown(
    screen.getByRole("button", { name: "アクションメニュー" }),
    { key: "Enter" }
  );
};

describe(VideoList, () => {
  it("renders the talent name", () => {
    render(<TestVideoList videos={[createVideo()]} />, {
      wrapper: ActionToastProvider,
    });

    const row = screen.getByText("Test Video").closest("tr");

    expect(row).not.toBeNull();
    expect(
      within(row as HTMLElement).getByText("Talent A")
    ).toBeInTheDocument();
  });

  it("renders a fallback instead of crashing when the talent is missing", () => {
    render(<TestVideoList videos={[createVideo({ talent: null })]} />, {
      wrapper: ActionToastProvider,
    });

    const row = screen.getByText("Test Video").closest("tr");

    expect(row).not.toBeNull();
    expect(
      within(row as HTMLElement).getByText("タレント不明")
    ).toBeInTheDocument();
  });

  it("shows the published and updated dates in one column", () => {
    render(<TestVideoList videos={[createVideo()]} />, {
      wrapper: ActionToastProvider,
    });

    const row = screen.getByText("Test Video").closest("tr") as HTMLElement;
    const published = within(row).getByText("公開");
    const updated = within(row).getByText("更新");

    expect(published.closest("td")).toBe(updated.closest("td"));
    expect(
      published.closest("td")?.querySelectorAll("time[datetime]")
    ).toHaveLength(2);
  });

  it("shows the platform and video kind badges in one column", () => {
    render(<TestVideoList videos={[createVideo({ video_kind: "short" })]} />, {
      wrapper: ActionToastProvider,
    });

    const row = screen.getByText("Test Video").closest("tr") as HTMLElement;
    const platform = within(row).getByText("YouTube");
    const kind = within(row).getByText("ショート");

    expect(platform.closest("td")).toBe(kind.closest("td"));
  });

  it("shows the video kind badge of a stream", () => {
    render(<TestVideoList videos={[createVideo({ video_kind: "stream" })]} />, {
      wrapper: ActionToastProvider,
    });

    const row = screen.getByText("Test Video").closest("tr") as HTMLElement;

    expect(within(row).getByText("配信")).toBeInTheDocument();
  });

  describe("bulk actions", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("shows a success toast and clears the selection", async () => {
      vi.mocked(toggleVisibilityAction).mockResolvedValue({
        data: { skippedCount: 0, updatedCount: 1 },
        success: true,
      });

      renderWithToast();
      toggleSelectedVideos();

      await expect(
        screen.findByText("1 件の動画の表示状態を更新しました。")
      ).resolves.toBeInTheDocument();
      expect(toggleVisibilityAction).toHaveBeenCalledWith([
        "00000000-0000-4000-8000-000000000001",
      ]);

      await waitFor(() =>
        expect(screen.queryByText("1 件選択中")).not.toBeInTheDocument()
      );
    });

    it("shows an error toast and keeps the selection", async () => {
      vi.mocked(toggleVisibilityAction).mockResolvedValue({
        error: "更新できませんでした。",
        success: false,
      });

      renderWithToast();
      toggleSelectedVideos();

      await expect(
        screen.findByText("更新できませんでした。")
      ).resolves.toBeInTheDocument();
      expect(screen.getByText("1 件選択中")).toBeInTheDocument();
    });
  });

  describe("selection across lists", () => {
    const videoA = createVideo({
      id: "00000000-0000-4000-8000-00000000000a",
      title: "Video A",
    });
    const videoB = createVideo({
      id: "00000000-0000-4000-8000-00000000000b",
      title: "Video B",
    });
    const videoC = createVideo({
      id: "00000000-0000-4000-8000-00000000000c",
      title: "Video C",
    });
    const videoD = createVideo({
      id: "00000000-0000-4000-8000-00000000000d",
      title: "Video D",
    });
    const deletedVideo = createVideo({
      deleted_at: "2025-01-03T00:00:00Z",
      id: "00000000-0000-4000-8000-00000000000e",
      title: "Deleted Video",
    });

    beforeEach(() => {
      vi.clearAllMocks();
      vi.mocked(softDeleteAction).mockResolvedValue({ success: true });
      vi.mocked(restoreAction).mockResolvedValue({ success: true });
    });

    const selectAcrossLists = () => {
      const { rerender } = render(<TestVideoList videos={[videoA, videoB]} />, {
        wrapper: Wrapper,
      });
      select("Video A");
      select("Video B");

      return {
        moveToNextList() {
          rerender(<TestVideoList videos={[videoC]} />);
        },
      };
    };

    it("drops the selection that is no longer in the list", () => {
      const { moveToNextList } = selectAcrossLists();

      expect(screen.getByText("2 件選択中")).toBeInTheDocument();

      moveToNextList();

      expect(
        screen.getByText("動画を選択すると、まとめて操作できます。")
      ).toBeInTheDocument();

      select("Video C");

      expect(screen.getByText("1 件選択中")).toBeInTheDocument();
    });

    it("acts only on the videos selected in the current list", async () => {
      const { moveToNextList } = selectAcrossLists();
      moveToNextList();
      select("Video C");

      fireEvent.click(screen.getByRole("button", { name: "削除" }));
      const dialog = screen.getByRole("dialog");

      expect(within(dialog).getByText("Video C")).toBeInTheDocument();
      expect(within(dialog).queryByText("Video A")).not.toBeInTheDocument();
      expect(within(dialog).queryByText("Video B")).not.toBeInTheDocument();

      confirmDelete();

      await waitFor(() =>
        expect(softDeleteAction).toHaveBeenCalledWith([videoC.id])
      );
    });

    it("does not restore the selection when returning to the previous list", () => {
      const { rerender } = render(<TestVideoList videos={[videoA, videoB]} />, {
        wrapper: Wrapper,
      });
      select("Video A");

      rerender(<TestVideoList videos={[videoC]} />);
      rerender(<TestVideoList videos={[videoA, videoB]} />);

      expect(screen.getByLabelText("「Video A」を選択")).not.toBeChecked();
      expect(
        screen.getByText("動画を選択すると、まとめて操作できます。")
      ).toBeInTheDocument();
    });

    it('checks "select all" only when every video in the list is selected', () => {
      const { rerender } = render(<TestVideoList videos={[videoA, videoB]} />, {
        wrapper: Wrapper,
      });
      select("Video A");

      rerender(<TestVideoList videos={[videoC, videoD]} />);
      select("Video C");

      expect(screen.getByLabelText("すべて選択")).not.toBeChecked();

      select("Video D");

      expect(screen.getByLabelText("すべて選択")).toBeChecked();
    });

    it("deletes only the non-deleted videos shown in the dialog", async () => {
      render(<TestVideoList videos={[videoA, deletedVideo]} />, {
        wrapper: Wrapper,
      });
      fireEvent.click(screen.getByLabelText("すべて選択"));

      expect(screen.getByText("2 件選択中")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "削除" }));
      const dialog = screen.getByRole("dialog");

      expect(within(dialog).getByText("Video A")).toBeInTheDocument();
      expect(
        within(dialog).queryByText("Deleted Video")
      ).not.toBeInTheDocument();

      confirmDelete();

      await waitFor(() =>
        expect(softDeleteAction).toHaveBeenCalledWith([videoA.id])
      );
    });

    it("restores only the deleted videos shown in the dialog", async () => {
      render(<TestVideoList videos={[videoA, deletedVideo]} />, {
        wrapper: Wrapper,
      });
      fireEvent.click(screen.getByLabelText("すべて選択"));

      fireEvent.click(screen.getByRole("button", { name: "復元" }));
      const dialog = screen.getByRole("dialog");

      expect(within(dialog).getByText("Deleted Video")).toBeInTheDocument();
      expect(within(dialog).queryByText("Video A")).not.toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole("button", { name: "復元する" }));

      await waitFor(() =>
        expect(restoreAction).toHaveBeenCalledWith([deletedVideo.id])
      );
    });
  });

  describe("sorting", () => {
    it("links to the reversed order for the current field", () => {
      render(<TestVideoList searchParams="sortOrder=desc" videos={[]} />, {
        wrapper: Wrapper,
      });

      const link = screen.getByRole("link", { name: /更新日時/u });

      expect(link).toHaveAttribute("href", "/videos?sortOrder=asc");
      expect(link).toHaveTextContent("降順で並べ替え中");
      expect(getDateHeader()).toHaveAttribute("aria-sort", "descending");
    });

    it("links to another field in descending order, keeping the filters", () => {
      render(
        <TestVideoList
          searchParams="page=2&search=test&sortField=published_at&sortOrder=asc"
          sort={{ field: "published_at", order: "asc" }}
          videos={[]}
        />,
        { wrapper: Wrapper }
      );

      expect(screen.getByRole("link", { name: /更新日時/u })).toHaveAttribute(
        "href",
        "/videos?search=test&sortField=updated_at&sortOrder=desc"
      );
      expect(screen.getByRole("link", { name: /公開日時/u })).toHaveAttribute(
        "href",
        "/videos?search=test&sortField=published_at&sortOrder=desc"
      );
      expect(screen.getByRole("link", { name: /公開日時/u })).toHaveTextContent(
        "昇順で並べ替え中"
      );
      expect(
        screen.getByRole("link", { name: /更新日時/u })
      ).not.toHaveTextContent("並べ替え中");
      expect(getDateHeader()).toHaveAttribute("aria-sort", "ascending");
    });
  });

  describe("row actions", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("links to the video on the platform", () => {
      render(<TestVideoList videos={[createVideo()]} />, { wrapper: Wrapper });
      openMenu();

      const link = screen.getByRole("menuitem", { name: "YouTubeで見る" });

      expect(link).toHaveAttribute(
        "href",
        "https://www.youtube.com/watch?v=abcdefghijk"
      );
      expect(link).toHaveAttribute("target", "_blank");
    });

    it("toggles the visibility of the video", async () => {
      vi.mocked(toggleVisibilityAction).mockResolvedValue({
        data: { skippedCount: 0, updatedCount: 1 },
        success: true,
      });

      render(<TestVideoList videos={[createVideo()]} />, { wrapper: Wrapper });
      openMenu();
      fireEvent.click(screen.getByText("表示/非表示を切り替え"));

      const dialog = screen.getByRole("dialog");

      expect(within(dialog).getByText("Test Video")).toBeInTheDocument();

      fireEvent.click(
        within(dialog).getByRole("button", { name: "切り替える" })
      );

      await waitFor(() =>
        expect(toggleVisibilityAction).toHaveBeenCalledWith([
          "00000000-0000-4000-8000-000000000001",
        ])
      );
    });

    it("offers only restoring for a deleted video", async () => {
      vi.mocked(restoreAction).mockResolvedValue({ success: true });

      render(
        <TestVideoList
          videos={[createVideo({ deleted_at: "2025-01-03T00:00:00Z" })]}
        />,
        { wrapper: Wrapper }
      );
      openMenu();

      expect(screen.queryByText("削除")).not.toBeInTheDocument();

      fireEvent.click(screen.getByText("復元"));
      fireEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: "復元する",
        })
      );

      await waitFor(() =>
        expect(restoreAction).toHaveBeenCalledWith([
          "00000000-0000-4000-8000-000000000001",
        ])
      );
    });
  });
});
