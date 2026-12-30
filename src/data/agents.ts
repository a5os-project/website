export const commands = [
  {
    command: 'agent-worktree tests',
    text: 'Check out a separate branch, so two tasks don’t edit the same files.',
  },
  {
    command: 'agent-desktop tests --detach',
    text: 'Start a private virtual desktop with its own windows.',
  },
  {
    command: 'agent-job cargo test --locked',
    text: 'Run a heavy build at lower priority, so your own apps stay responsive.',
  },
  {
    command: 'agent-view tests',
    text: 'Watch what’s happening. Add --control to take over.',
  },
];
