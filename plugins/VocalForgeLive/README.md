# VocalForge Live

A Windows x64 VST3 vocal strip for live monitoring. In REAPER, open the vocal track's **FX** browser and search for **VocalForge Live**. Arm the track and enable input monitoring to hear it on a microphone. REAPER supplies the controls and saves their values with the project.

To install on another Windows machine, copy the contents of `Windows-x64` into `%LOCALAPPDATA%\Programs\Common\VST3\SoundDesk Studio`. In REAPER, choose **Options → Preferences → Plug-ins → VST → Re-scan**.

## Controls

| Control | How to use it |
| --- | --- |
| Low cut | Start at 80 Hz. Raise it to remove rumble or lower it to keep more of the voice's low end. |
| De-esser frequency | Sets the frequency where the high band splits off. Start at 6.5 kHz and adjust while listening to S and SH sounds. |
| De-esser max reduction | Caps attenuation of that band when it crosses the detector threshold. Set to 0 dB to hear the difference. |
| Compressor threshold and ratio | Lower the threshold to catch more of the vocal. A ratio of 3:1 is the default. Set 1:1 to pass dynamics through. Attack is 8 ms and release is 120 ms. |
| Output trim | Match the processed level to the bypassed level before comparing the two. |

## Latency

Both channels use the same dynamics gain to preserve the stereo image. The filters and detectors work on the current sample. Attack and release change how quickly gain moves while audio continues to pass. The VST3 reports zero samples of latency. Live microphone monitoring also includes the interface, driver, DAW buffer and any other effects in the signal path.

REAPER 7.44 x64 loaded the release and reported 0 samples for the instance and the track FX chain. The audio regression test checks the delivered binary at 44.1, 48, 88.2, 96 and 192 kHz with block sizes from 16 to 1024 samples. It checks impulses at startup and on both sides of block boundaries, plus bypass, filter response, stereo linking, compression, output trim and preset recall.

## Rebuild and test

Run these commands from this directory in a Windows x64 w64devkit shell. The build used w64devkit 1.23.0. The single-file VST3 and its framework notice are written to `Windows-x64`.

```sh
mkdir -p build
git clone https://github.com/DISTRHO/DPF.git build/DPF
git -C build/DPF checkout 4238e1c7f0351bbe488d79f0899c540543ac7583
make windows-x64 NOOPT=true
```

Run the binary audio test in a Windows x64 Python environment with NumPy and Pedalboard installed.

```sh
python test_audio.py
```
