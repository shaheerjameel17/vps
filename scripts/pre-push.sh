#!/bin/sh
# Refuses any push that updates or deletes main on any remote (ENG-004 §4).
# Git passes one line per ref on stdin:
#   <local ref> <local sha> <remote ref> <remote sha>
# Only the remote ref matters, so HEAD:main, other:main and :main are caught.

blocked=0
while read -r local_ref local_sha remote_ref remote_sha || [ -n "$local_ref" ]; do
  if [ "$remote_ref" = "refs/heads/main" ]; then
    blocked=1
  fi
done

if [ "$blocked" -eq 1 ]; then
  echo "Push refused: direct pushes, force pushes and deletion of 'main' are not allowed (ENG-004 §4)." >&2
  echo "Push your issue branch and open a pull request instead." >&2
  exit 1
fi
