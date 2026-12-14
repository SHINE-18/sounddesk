NAME = VocalForgeHarmony
FILES_DSP = VocalForgeHarmony.cpp
DPF_PATH ?= ../VocalForgeLive/build/DPF
DPF_BUILD_DIR = build/obj
DPF_TARGET_DIR = build/bin

include $(DPF_PATH)/Makefile.plugins.mk

all: vst3

ifeq ($(WINDOWS)$(CPU_X86_64),truetrue)
.PHONY: windows-x64
windows-x64: vst3
	mkdir -p Windows-x64
	cp "$(vst3)" Windows-x64/VocalForgeHarmony.vst3
	cp "$(DPF_PATH)/LICENSE" Windows-x64/DPF-LICENSE.txt
endif
