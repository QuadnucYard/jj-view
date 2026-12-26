# JJ View changes from upstream

This fork adds ways to edit a stack, review a different workspace from the one
in Source Control, and manage bookmarks and tags directly from the graph.
The comparison tracks [`QuadnucYard/jj-view`](https://github.com/QuadnucYard/jj-view)
against the last integrated upstream revision,
[`brychanrobot/jj-view` at `1baae9d9`](https://github.com/brychanrobot/jj-view/commit/1baae9d9e8b26a63ce919d04d8f2657ff694f1d7).
See the [README](../README.md) for features shared with upstream.

## Features and workflow changes

### Editing history

| Upstream workflow | What the fork adds |
| --- | --- |
| Save a description or commit from SCM | **Set Description** uses a save icon and **Commit** uses a checkmark. In the standalone app the checkmark sits beside each message box and the draft stays visible until the working copy changes. In VS Code the JJ toolbar actions appear only on Jujutsu providers, keeping duplicate buttons off Git repositories. |
| Set the working-copy description from a prompt | **Describe** opens a prefilled prompt for a mutable change. For an empty ancestor, use its graph row. An empty VS Code SCM group can target the working copy instead. |
| Abandon selected revisions | Only **Abandon** has a trash button on the SCM group. Choose **Abandon Descendants** from the SCM or graph context menu to preview and confirm abandoning the selected revision **and** its descendants. All affected revisions must be mutable. |
| Squash a revision into a parent or ancestor | **Squash Descendants into This Revision** folds all descendant branches into the selected change. Review the combined description before completing the squash. JJ View checks that all affected changes are mutable and that the reviewed set still matches. |
| Squash selected lines into the parent | **Squash Selection into Ancestor** sends just the selected lines from a mutable revision to a chosen mutable ancestor. |
| Pick a revision by a truncated subject | Search the full subject and message body. The standalone app also shows a scrollable preview of the highlighted revision's message. |
| Undo a repository operation | **Revert** on a single graph row creates a child that reverses that commit's changes. Existing descendants stay in place. Immutable commits are eligible except for the root. |
| Inspect a failed rewrite in the log | When JJ rejects a supported rewrite as immutable, **Modify Immutable Commits** retries that operation once with `--ignore-immutable`. The root remains protected. |

### Repositories and workspaces

| Upstream workflow | What the fork adds |
| --- | --- |
| The graph follows the active editor's repository | Choose a repository and then a workspace in the graph toolbar. **Follow Editor** is opt-in and remembered. Switching back restores the graph selection and scroll position while the view stays open. |
| Browse a repository in Source Control | In VS Code, **Switch Workspace in SCM** remembers one checkout per repository and keeps separate description drafts. The graph, SCM and Explorer can show different checkouts. |
| Add, forget or delete workspaces | **Refresh Workspace** snapshots the chosen checkout, including one outside the open folders. **Update Stale Workspace** recovers the affected checkout from its badge or an error notification. Badges distinguish stale checkouts from missing directories. |

### Graph, bookmarks and tags

| Upstream workflow | What the fork adds |
| --- | --- |
| Read JJ change IDs | **Show Git commit IDs** adds an aligned column with the shortest unique prefix emphasized and the full hash on hover. `jj-view.graphShowCommitId` defaults to `false`. |
| Read reference badges alongside the subject | Graph lanes compress as the pane narrows. Badges shorten progressively, keeping distinguishing words, issue numbers and versions when possible. Lower-priority badges fold into **+N** and extra row buttons move to **More Actions**. |
| Right-click a graph revision | Actions appear in six groups for inspecting, editing, creating, rewriting, publishing and abandoning revisions. The three squash actions stay together. On short screens, scroll the standalone menu to reach the last group. |
| Inspect bookmarks and tags | The graph and Commit Details group matching tags and tracked bookmarks at the same commit. Untracked bookmarks, including those from PR forks, keep their own purple remote badges. Local bookmarks are blue. The graph marks trunk with a purple branch icon, shows conflicts and target age, and fades older non-trunk bookmarks. |
| Compare bookmarks with remotes | Only tracked remotes count. Arrows and numbers match the badge color. ↑ means ahead and ↓ means behind. Counts hide as space shrinks. A trailing + marks a lower bound and ≠ means comparison data is unavailable. When tracked targets differ, **1/2** means one of two matches. Hover for each comparison. |
| Move bookmarks and view tags | Rename local bookmarks, create or delete local tags, and drag a tag to move it. **Forget** removes a local bookmark or tag and clears tracking while preserving remote copies. Remote badges are read-only. Dragging one leaves the commit in place. |
| Upload a change or stack | **Push** sends only the clicked local bookmark or tag. It chooses the sole matching remote or the only configured remote, and asks when ambiguous. **Push to Remote** always opens the picker. |
| Copy revision IDs | **Copy Name** works on bookmark, tag, workspace and forge status badges. Remote names such as `release@origin` also work in tag search. Workspace badges show their registered path on hover and offer **Copy Path**. |

### Commit Details, files and editors

| Upstream workflow | What the fork adds |
| --- | --- |
| Preview a commit from the graph | Double-click to keep the tab open. Opening a file diff also keeps its source tab. `jj-view.commit.maxOpenDetails` defaults to `10`. Least recently used tabs close first, with visible tabs and unsaved drafts protected. |
| Read the current commit snapshot | **Refresh change details** snapshots workspaces containing the change and preserves draft text. This also runs on open by default (`jj-view.commit.refreshOnOpen`). |
| Browse a flat list of changed files | Toggle between a denser list and a compact folder tree. The layout persists across tabs and sessions, while collapsed folders belong to each tab. Renames show `new ← old` with both full paths on hover. |
| Read relative dates and edit the message | Author and committer ages appear beside localized timestamps with seconds and UTC offsets. The message and file columns fit side by side when the configured rulers and editor font allow it. |
| Work with individual SCM files | Copy absolute or repository-relative paths in SCM and Commit Details. VS Code SCM folder menus also offer restore and squash into a parent, ancestor or child where eligible. Immutable ancestor folders stay read-only. |
| Inspect a file's history | VS Code shows **JJ line blame** on the cursor line in working files, revisions and diffs. It distinguishes unsaved edits from working-copy lines. `jj-view.blame.enabled` defaults to `true` and yields to Git inline blame. **Prefer JJ Blame in This Workspace** is reversible. |

## Fixes and performance

### Graph and workspace selection

- Graph commands use the displayed checkout and selection even when SCM targets another workspace. Switching focus after a stale-workspace error still recovers the original checkout.
- The standalone Working Copy group's abandon actions always target `@`, even with another revision selected in the graph.
- **Upload Stack** uses layers and **Rebase onto Selected** uses opposing arrows in both hosts.
- Rapid clicks no longer bounce between selections or show files from an older preview. The graph restores its contents when VS Code resumes.
- Filtered history leaves a gap where parents were omitted, so unrelated commits no longer appear connected. Bookmark sync checks include remotes outside the visible graph and exclude JJ's local Git mirror.
- Commit previews stay clear of the drop target while dragged bookmarks and tags follow the pointer. **Escape** cancels a drag without clearing selection. Hover actions stay hidden if they would appear directly under a stationary pointer.
- Workspace deletion rechecks the confirmed directory. If it has disappeared, forgetting the registration requires separate confirmation.

### Files, diffs and conflicts

- **Show Details** uses a preview icon and **Squash Hunk into Parent** uses the same down arrow as other parent squashes.
- **Opening files in VS Code** preserves the selection and scroll position when jumping from a revision or diff to the working file. SCM clicks reuse the active editor group, and symlinked workspace paths reuse existing tabs.
- **After a commit**, open working-copy diffs for committed files follow the committed change, even if SCM hides the parent. Uncommitted files, unsaved buffers and explicit comparisons keep their targets.
- **During refresh**, diff reads retry when cached data changes mid-read. Concurrent saves to the same revision and file through different editor paths no longer let an older read replace newer content.
- **VS Code decorations** follow the correct revision. Gutter markers refresh after commit or squash even when the file stays open. Conflicted paths retain nested folders and spaces on Windows.
- **VS Code merge editors** reconnect after a repository reopens. Changed inputs require approval when a resolution has unsaved edits. Saving a successful resolution no longer triggers a stale-input warning.

### Commit Details

- **Refresh change details** shows a spinner while the refresh runs.
- Changed files and conflicts appear before line counts finish. Late counts cannot overwrite a newer revision's file list.
- Range selection follows visible tree order. Collapsing a folder removes hidden files from the selection before a file action runs.
- Message text, selection and ruler highlights stay aligned when scrolling or resizing.

## Platform and development fixes

- The standalone **Manage Authentication** picker displays icons beside its labels and keeps icon markup out of search results.
- **Linux and WSL** use polling in the VS Code extension even when `jj-view.fileWatcherMode` is `watch`, avoiding native watcher hangs. The standalone Linux server retains its own watcher.
- **Windows builds** run the formatter through Node and let Go select the server executable name, so rebuilding updates `jj-view.exe`.
- **Standalone web development** uses the source entry point for hot reload and serves built worker assets from `/dist` without transforming them.

## Updating this comparison

Update this document in the same commit as each change, including upstream
merges. Run these commands from the repository root to include work in `@`
even before it reaches `main`. The fork point identifies the integrated
baseline even when the local `main@upstream` bookmark has moved ahead.

```sh
jj --no-pager log -r 'fork_point(@ | main@upstream)' -G -T 'commit_id ++ "\n"'
jj --no-pager log -r 'main@upstream..@' -G -T builtin_log_oneline
jj --no-pager diff --from 'fork_point(@ | main@upstream)' --to '@' --stat
```

Replace `--stat` with `--git -- <path>` to verify each affected area.
Update the upstream link when the baseline changes. Group related changes by workflow and
remove differences that were reverted or adopted upstream. Check for changes
that only add tests or documentation. For example, upstream already provides
**Simplify Parents**. The fork adds VS Code menu tests for it.
