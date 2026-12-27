# Check that a room note survives reopening

A receptionist needs to leave a note for the next shift. Use the [RoomLedger fixture and its Save and Cancel criteria](../README.md). Verify the current build before presenting. This exercise uses disposable memory only.

From the example directory run `node server.mjs`. Use only the exact loopback URL it prints. Start in a fresh, visible browser context. Read the original note. Stop if the origin changes or the note belongs to an unexpected fixture.

| Source | Say | Do visibly | Expected result | Pause or branch |
| --- | --- | --- | --- | --- |
| Save | “Watch what the next shift will see.” | Enter “Quiet side, please” and choose Save. | The result reports Saved. | “Is it really there?” |
| Reopen | “Let’s check the room again.” | Choose Reopen note. | The edited value remains. | Pause for a question. |
| Cancel | “I’ll discard a second edit.” | Enter another value, choose Cancel and reopen. | The saved value remains unchanged. | Try a narrow viewport and inspect the controls. |

For a requested failure demonstration, first restore the note, verify it and stop the working instance. Start a separate instance with `node server.mjs --broken` and repeat Save and Reopen. The receipt claims success while the original value remains. Keep the instances separate.

Restore the original value on the working instance and reopen to verify. Close owned tabs, stop each owned server and verify its URL no longer responds. Never use a real booking.
