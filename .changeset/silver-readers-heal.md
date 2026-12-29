---
"@effect-vfs/nfs": patch
---

Release the last byte of an NFS lock when unlocking from the maximum offset through EOF, keeping the preceding bytes locked.
