# --- CONFIG ---
SHADER      = chamber.frag
WIDTH       = 1920
HEIGHT      = 1080
HIDECURSOR  = true
BENCHMARK   = true
DEBUG       = false
SCISSORS    = true
RENDERER    = GTK

# --- PATHS & TOOLS ---
SHADERDIR   = pathtracer
GENDIR      = gen
OBJDIR      = obj
BINDIR      = bin
SRCDIR      = src
TEMPLATES   = template

NASM       ?= nasm
OBJCOPY    ?= objcopy
PYTHON     ?= python3
CC          = cc
MINIFY      = mono ./tools/shader_minifier.exe -v

# --- FLAGS & OPTIONS ---
GLVERSION   = '\#version 400'
I_X         = 'float i_X=$(WIDTH).;'
I_Y         = 'float i_Y=$(HEIGHT).;'
VSHADER     = vshader.vert

COPTFLAGS = -Oz -march=nocona -fno-ident \
            -fno-plt -fno-stack-protector -fno-stack-check -fno-unwind-tables \
            -fno-asynchronous-unwind-tables -fomit-frame-pointer -ffast-math -no-pie \
            -fno-pic -fno-PIE -ffunction-sections -fdata-sections -fmerge-all-constants \
            -funsafe-math-optimizations -malign-data=cacheline -fsingle-precision-constant \
            -mno-fancy-math-387 -mno-ieee-fp -fno-builtin -fwhole-program -fno-exceptions \
            -fvisibility=hidden -nostartfiles -nostdlib \
            -fno-ipa-sra -fno-split-wide-types -fno-partial-inlining -fcf-protection=none -Wa,--noexecstack
COPTFLAGS  += `pkg-config --cflags-only-I gtk+-3.0`
COPTFLAGS  += -DWIDTH=$(WIDTH) -DHEIGHT=$(HEIGHT)

# Feature-Toggles
ifeq ($(HIDECURSOR),true)
    COPTFLAGS += -DHIDECURSOR
endif
ifeq ($(BENCHMARK),true)
    COPTFLAGS += -DBENCHMARK
endif
ifeq ($(SCISSORS),true)
    COPTFLAGS += -DSCISSORS
endif

ifeq ($(DEBUG),true)
    COPTFLAGS += -DDEBUG
    LIBS      += -lc
else
endif

ifeq ($(BENCHMARK),true)
    LIBS += -lc
endif

LIBS += -lGL
    SRCFILE = main.c
    LIBS += `pkg-config --libs-only-l gtk+-3.0`

CFLAGS = -std=gnu99 -nodefaultlibs $(COPTFLAGS)

# Smol Setup
SMOLLOADER  = dnload
ALIGNSTACK  = true
SECTIONORDER = td

SMOLFLAGS = --keeptmp --smolrt "$(PWD)/smol/rt" --smolld "$(PWD)/smol/ld" \
            --det -funsafe-dynamic -fno-ifunc-support --section-order=$(SECTIONORDER)

ifeq ($(ALIGNSTACK),true)
    SMOLFLAGS += -falign-stack
else
    SMOLFLAGS += -fno-align-stack
endif
ifeq ($(SMOLLOADER),dlfixup)
    SMOLFLAGS += -fuse-$(SMOLLOADER)-loader
endif
ifeq ($(SMOLLOADER),dnload)
    SMOLFLAGS += -fuse-$(SMOLLOADER)-loader -c
endif

VNDH_FLAGS  = -DNO_CHEATING
AVNDH_FLAGS = -l -v --vndh vondehi


# --- BUILD RULES ---

all: sh vndh okp

# CREATE FOLDERS
%/:
	@mkdir -vp "$@"

.SECONDARY:

$(GENDIR)/shaders.h: $(GENDIR)/ $(TEMPLATES)/$(VSHADER) $(SHADERDIR)/$(SHADER)
	cp $(TEMPLATES)/$(VSHADER) $(GENDIR)/vshader.vert
	# OPTIMIERUNG: Temp-Files im GENDIR, ermöglicht paralleles 'make -j'
	echo $(GLVERSION) > $(GENDIR)/shader.frag.tmp
	echo $(UVLINE)   >> $(GENDIR)/shader.frag.tmp
	echo $(I_X)      >> $(GENDIR)/shader.frag.tmp
	echo $(I_Y)      >> $(GENDIR)/shader.frag.tmp
	cat $(GENDIR)/shader.frag.tmp $(SHADERDIR)/$(SHADER) > $(GENDIR)/shader.frag
	rm $(GENDIR)/shader.frag.tmp

ifeq ($(DEBUG),true)
	$(MINIFY) $(GENDIR)/shader.frag --no-renaming --format indented --no-sequence --no-inlining -o $(GENDIR)/min_shader.frag
	$(MINIFY) $(GENDIR)/vshader.vert $(GENDIR)/shader.frag -v --no-renaming --no-sequence --no-inlining -o $@
else
	$(MINIFY) $(GENDIR)/shader.frag --no-renaming --format indented --no-sequence --no-inlining -o $(GENDIR)/min_shader.frag
	$(MINIFY) $(GENDIR)/vshader.vert $(GENDIR)/shader.frag -v --aggressive-inlining --move-declarations -o $@
endif
	./tools/replace.py $@


$(OBJDIR)/%.o: $(SRCDIR)/$(SRCFILE) $(OBJDIR)/ $(GENDIR)/shaders.h
	$(CC) $(CFLAGS) -c "$<" -o "$@"
	$(OBJCOPY) -R .note.gnu.property -R .note.GNU-stack -R .bss -R .text -R .data $@
	$(OBJCOPY) $@ --set-section-alignment *=1 -g -x -X -S --strip-unneeded
	size $@

$(BINDIR)/%.elf: $(SRCDIR)/%.c $(BINDIR)/ $(GENDIR)/shaders.h
	$(CC) $(CFLAGS) $(LIBS) "$<" -o "$@"
	strip --strip-unneeded $@
	sstrip -z $@
	size $@

$(BINDIR)/main.smol: $(OBJDIR)/main.o $(BINDIR)/
	$(PYTHON) ./smol/smold.py $(SMOLFLAGS) $(LIBS) $< $@

$(GENDIR)/%.lzma: $(BINDIR)/main.smol
	./tools/autovndh.py $(AVNDH_FLAGS) --nostub $< > $@

$(BINDIR)/%.vndh: $(GENDIR)/main.lzma
	$(NASM) -fbin $(VNDH_FLAGS) -o $(GENDIR)/vondehi vondehi/vondehi.asm
	cat $(GENDIR)/vondehi $(GENDIR)/main.lzma > $@

$(BINDIR)/main.sh: tools/shelldropper.sh $(GENDIR)/main.lzma
	cat $^ > $@
	chmod +x $@

$(BINDIR)/main.okp: $(BINDIR)/main.smol
	cp $< fastOKP/uncompressed
	make -C fastOKP all
	mv fastOKP/smol.okp $@

# --- ALIASES & UTILS ---

vndh: $(BINDIR)/main.vndh
okp:  $(BINDIR)/main.okp
sh:   $(BINDIR)/main.sh
smol: $(BINDIR)/main.smol
elf:  $(BINDIR)/main.elf

delokp:
	-rm fastOKP/onekpaq_context.cache

run: smol
	./$(BINDIR)/main.smol

runsmol: clean smol
	./tools/analyze.py $(BINDIR)/main.smol
	./$(BINDIR)/main.smol

runokp: clean okp
	./tools/analyze.py $(BINDIR)/main.okp $(BINDIR)/main.smol
	./$(BINDIR)/main.okp

runvndh: clean vndh
	./tools/analyze.py $(BINDIR)/main.vndh $(BINDIR)/main.smol
	./$(BINDIR)/main.vndh

all: sh vndh okp
	./tools/analyze.py bin/*

purge: clean delokp

clean:
	@$(RM) -vrf $(OBJDIR) $(BINDIR) $(GENDIR)

.PHONY: all clean purge delokp run runsmol runokp runvndh	chmod +x $@
