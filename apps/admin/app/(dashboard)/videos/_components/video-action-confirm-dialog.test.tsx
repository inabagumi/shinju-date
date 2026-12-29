import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { VideoActionDialogProps } from "../_lib/use-video-action";
import { VideoActionConfirmDialog } from "./video-action-confirm-dialog";

describe(VideoActionConfirmDialog, () => {
  const firstMockVideo = { id: "1", title: "Test Video 1" };
  const mockVideos = [firstMockVideo, { id: "2", title: "Test Video 2" }];

  it("renders delete dialog with warning for single video", () => {
    const onConfirm = vi.fn<VideoActionDialogProps["onConfirm"]>();
    const onOpenChange = vi.fn<VideoActionDialogProps["onOpenChange"]>();

    render(
      <VideoActionConfirmDialog
        action="delete"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={[firstMockVideo]}
      />
    );

    expect(screen.getByText("動画を削除")).toBeInTheDocument();
    expect(
      screen.getByText("以下の動画を削除します。この操作は取り消せません。")
    ).toBeInTheDocument();
    expect(screen.getByText("Test Video 1")).toBeInTheDocument();
  });

  it("shows keyword confirmation for all delete operations", () => {
    const onConfirm = vi
      .fn<VideoActionDialogProps["onConfirm"]>()
      .mockResolvedValue(undefined);
    const onOpenChange = vi.fn<VideoActionDialogProps["onOpenChange"]>();

    render(
      <VideoActionConfirmDialog
        action="delete"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={[firstMockVideo]}
      />
    );

    expect(
      screen.getByText("続行するには「DELETE」と入力してください")
    ).toBeInTheDocument();

    // Button should be disabled initially
    const confirmButton = screen.getByRole("button", { name: /削除する/iu });

    expect(confirmButton).toBeDisabled();
  });

  it("requires keyword confirmation for all delete operations", () => {
    const onConfirm = vi.fn<VideoActionDialogProps["onConfirm"]>();
    const onOpenChange = vi.fn<VideoActionDialogProps["onOpenChange"]>();

    const { rerender } = render(
      <VideoActionConfirmDialog
        action="delete"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={[firstMockVideo]}
      />
    );

    // Should show keyword input for single video
    expect(
      screen.getByText("続行するには「DELETE」と入力してください")
    ).toBeInTheDocument();

    rerender(
      <VideoActionConfirmDialog
        action="delete"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={mockVideos}
      />
    );

    // Should show keyword input for multiple videos
    expect(
      screen.getByText("続行するには「DELETE」と入力してください")
    ).toBeInTheDocument();
  });

  it("renders restore dialog", () => {
    const onConfirm = vi.fn<VideoActionDialogProps["onConfirm"]>();
    const onOpenChange = vi.fn<VideoActionDialogProps["onOpenChange"]>();

    render(
      <VideoActionConfirmDialog
        action="restore"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={mockVideos}
      />
    );

    expect(screen.getByText("動画を復元")).toBeInTheDocument();
    expect(screen.getByText(/2件の動画を復元します/u)).toBeInTheDocument();
  });

  it("renders toggle visibility dialog", () => {
    const onConfirm = vi.fn<VideoActionDialogProps["onConfirm"]>();
    const onOpenChange = vi.fn<VideoActionDialogProps["onOpenChange"]>();

    render(
      <VideoActionConfirmDialog
        action="toggle"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={mockVideos}
      />
    );

    expect(screen.getByText("表示状態を切り替え")).toBeInTheDocument();
    expect(
      screen.getByText(/2件の動画の表示状態を切り替えます/u)
    ).toBeInTheDocument();
  });

  it("displays all videos in the list", () => {
    const onConfirm = vi.fn<VideoActionDialogProps["onConfirm"]>();
    const onOpenChange = vi.fn<VideoActionDialogProps["onOpenChange"]>();

    render(
      <VideoActionConfirmDialog
        action="delete"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={mockVideos}
      />
    );

    expect(screen.getByText("対象動画 (2件):")).toBeInTheDocument();
    expect(screen.getByText("Test Video 1")).toBeInTheDocument();
    expect(screen.getByText("Test Video 2")).toBeInTheDocument();
  });

  it("renders different button text based on action", () => {
    const onConfirm = vi.fn<VideoActionDialogProps["onConfirm"]>();
    const onOpenChange = vi.fn<VideoActionDialogProps["onOpenChange"]>();

    const { rerender } = render(
      <VideoActionConfirmDialog
        action="delete"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={[firstMockVideo]}
      />
    );

    expect(
      screen.getByRole("button", { name: /削除する/iu })
    ).toBeInTheDocument();

    rerender(
      <VideoActionConfirmDialog
        action="restore"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={[firstMockVideo]}
      />
    );

    expect(
      screen.getByRole("button", { name: /復元する/iu })
    ).toBeInTheDocument();

    rerender(
      <VideoActionConfirmDialog
        action="toggle"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={[firstMockVideo]}
      />
    );

    expect(
      screen.getByRole("button", { name: /切り替える/iu })
    ).toBeInTheDocument();
  });

  it("runs delete only after DELETE is entered", async () => {
    const onConfirm = vi
      .fn<VideoActionDialogProps["onConfirm"]>()
      .mockResolvedValue(undefined);
    const onOpenChange = vi.fn<VideoActionDialogProps["onOpenChange"]>();

    render(
      <VideoActionConfirmDialog
        action="delete"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={[firstMockVideo]}
      />
    );

    const confirmButton = screen.getByRole("button", { name: "削除する" });
    const keywordInput = screen.getByLabelText(
      "続行するには「DELETE」と入力してください"
    );

    fireEvent.change(keywordInput, { target: { value: "delete" } });

    expect(confirmButton).toBeDisabled();

    fireEvent.change(keywordInput, { target: { value: "DELETE" } });

    expect(confirmButton).toBeEnabled();

    fireEvent.click(confirmButton);

    expect(onConfirm).toHaveBeenCalledOnce();

    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it("does not require a keyword to restore or toggle", () => {
    const onConfirm = vi
      .fn<VideoActionDialogProps["onConfirm"]>()
      .mockResolvedValue(undefined);
    const onOpenChange = vi.fn<VideoActionDialogProps["onOpenChange"]>();

    render(
      <VideoActionConfirmDialog
        action="restore"
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
        open={true}
        videos={[firstMockVideo]}
      />
    );

    expect(
      screen.queryByLabelText("続行するには「DELETE」と入力してください")
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "復元する" })).toBeEnabled();
  });
});
