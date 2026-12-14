# Live vocals with a Yamaha DM3 and Cubase 16

Use one mono vocal mic and one spare DM3 return channel. The Windows computer runs the VST3. Keep the vocal mic on its usual DM3 channel so the lead and the singer's monitor stay on the desk when you mute the harmony return. This USB setup works with the DM3 and DM3 Standard. [Yamaha DM3 USB interface](https://usa.yamaha.com/products/proaudio/mixers/dm3/index.html)

## Choose the sound

The [nine-second audio example](VocalForge-vocal-demo.wav) plays the same synthetic sung phrase three times. At 0 seconds you hear the dry melody, at 3 seconds the melody with third-and-fifth backing voices, and at 6 seconds the chord vocoder alone.

| Cubase insert | What you hear from the return | Timing |
| --- | --- | --- |
| VocalForge Chords | A synth chord articulated by the singer. Select **Chord root**, **Chord type** and **Register**. Change the root and type as the band changes chords, by hand or with Cubase automation. | 0 samples of plug-in delay. The USB round trip and driver buffers add time. |
| VocalForge Harmony | Pitch-shifted backing vocals. Set the **Song key** and **Scale**, then choose **Third above**, **Third below**, or **Third + fifth**. The intervals follow the scale as the singer changes notes. | 16 ms nominal plug-in delay at 48/96 kHz. Voiced-note detection also affects when the backing voices enter. |
| VocalForge Harmony in **Tuned lead** mode | A single corrected lead vocal. **Pitch response** sets how quickly the correction moves. Try 24 ms, then lower it for a more obvious tuning effect. | Same pitch-processing delay. This mode is for replacing the lead in the PA. |

For example, with **Harmony** set to C major and **Third + fifth**, singing C returns E and G. Singing D returns F and A. Add the original singer using the desk fader. With **Chords** set to C major, the chord stays C–E–G across both syllables. Use Harmony on an isolated singer; other voices or instruments bleeding into the mic can affect its note choice. It follows the selected scale and melody; it does not listen to the band for chord changes.

## Patch one harmony return

The example assumes a local mic plugged into INPUT 1 and a spare desk channel CH 16. USB input and output numbers below are from the computer's point of view. Pick other free ports if these are in use. Save your current scene before changing a show patch.

1. Connect the rear **USB TO HOST** port on the desk to the Windows computer. In Cubase 16, open **Edit → Settings → Audio** and select **Yamaha Steinberg USB ASIO**. Use the desk's sample rate in the Cubase project. [Yamaha DM3 owner's manual](https://usa.yamaha.com/files/download/other_assets/1/1525801/dm3_en_om_b1.pdf#page=12) · [Cubase audio setup](https://www.steinberg.help/r/cubase-pro/16.0/en/cubase_nuendo/topics/setting_up/setting_up_audio_t.html)
2. On the DM3, keep **CH 1** patched to local **INPUT 1**. In **SETUP → PATCH → OUTPUT**, verify **USB OUT 1** carries **INPUT 1**. This is the factory assignment. For a custom scene, verify the source on the desk and that the Cubase input meter follows only that mic. [Yamaha default patches](https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/7398974603.html) · [DM3 patch screen](https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/6296273035.html)
3. In Cubase **Edit → Settings → Audio → Connections**, add a **mono input bus** on DM3 USB input **1** and a **mono output bus** on DM3 USB output **3**. Name them **Vocal mic** and **Harmony return**. Reserve output 3 for this return. [Cubase 16 bus setup](https://www.steinberg.help/r/cubase-pro/16.0/en/cubase_nuendo/topics/audio_connections/audio_connections_input_and_output_busses_adding_t.html)
4. Create one **mono audio track**. Choose **Vocal mic** as its input and **Harmony return** as its output. Insert **VocalForge Harmony**, select the song key and **Third + fifth**, then enable the track's **Monitor** speaker button. Set the insert mix to **100% wet** if the host exposes a mix control. Use software monitoring through Cubase for the effect track. **VocalForge Chords** uses the same routing. [Cubase monitoring](https://www.steinberg.help/r/cubase-pro/16.0/en/cubase_nuendo/topics/setting_up/setting_up_audio_monitoring_c.html)
5. With the spare DM3 fader down, select **CH 16 → INPUT** and patch that single channel to **USB 3**. Name it **Harmony** and assign it to stereo L/R. Keep the USB send feeding Cubase sourced only from the original mic. Routing the return or main LR back to the monitored computer input creates a feedback loop. [Yamaha input patching](https://manual.yamaha.com/pa/mixers/dm3/rm/en-US/6346126475.html)
6. Have the singer sustain a note. Cue the return in headphones, then raise its fader under the lead. Mute CH 16 to drop the harmonies while the singer continues. Use this fader for muting the effect during the show; bypassing the Cubase insert can send a second dry vocal to the desk.

## Tune only the lead

Start with the harmony return down. Select **Tuned lead**, set the key and scale, and cue the corrected return. When it sounds right, remove the original dry CH 1 from the **main stereo bus**, keep its USB feed active, and bring up CH 16 as the lead in the PA. Keep the original mic feeding the singer's monitor mix if desired. For a computer dropout, mute CH 16 and reassign CH 1 to stereo L/R. For backing harmonies again, return to the parallel patch above.

## Soundcheck and verification

The Yamaha driver buffer and two USB transfers add to the effects-return delay. Try a 64- or 128-sample ASIO buffer at soundcheck and sing with the full show session running. Raise the buffer if you hear clicks. A console-to-console loopback measurement gives the actual round-trip delay for your rig.

The Cubase 16 scanner recognized both Windows x64 binaries. Independent VST3 host tests checked the chord pitches, tuning, sample-rate changes and latency at 44.1, 48, 96 and 192 kHz. The Chords impulse response starts on the input sample. Harmony reports 768 samples at 48 kHz and 1536 samples at 96 kHz. Hardware round-trip latency and concert performance need a soundcheck on the physical rig.

## Files and rebuild

The distributable files are in [VocalForgeChords/Windows-x64](VocalForgeChords/Windows-x64) and [VocalForgeHarmony/Windows-x64](VocalForgeHarmony/Windows-x64). To install on another Windows x64 machine, copy the binaries and accompanying DPF license into `%LOCALAPPDATA%\Programs\Common\VST3\SoundDesk Studio`. Open Cubase and search the insert menu for **VocalForge**.

Both builds use the same pinned DPF checkout and w64devkit toolchain as [VocalForge Live](VocalForgeLive/README.md#rebuild-and-test). From each new plug-in directory, run `make windows-x64 NOOPT=true` in the w64devkit shell. Run `python test_audio.py` with NumPy and Pedalboard installed to exercise that release.
