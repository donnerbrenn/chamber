# CHAMBER

A 4K exegfx for Linux x86_64 released at Revision 2026
Framework based on Blackles Linux OpenGL examples (GTK). https://github.com/blackle/Linux-OpenGL-Examples

## Tools used to do this production:
- Shader Minifier http://www.ctrl-alt-test.fr/glsl-minifier/
- smol https://github.com/PoroCYon/smol
- vondehi https://gitlab.com/PoroCYon/vondehi
- oneKpaq https://github.com/temisu/oneKpaq

## Dependencies:
- ibglib2.0-0
- libgtk-3-0
- libgl
- libdispatch (When using oneKpaq)
- tqdm (When using vondehi)
### Build uncompressed binary:
make clean smol

### Clean project:
make clean

### Purge oneKpaq cache:
make purge

### Build LZMA-packed target with a shell script dropper:
  make sh

### Build LZMA-packed target with vondehi as dropper:
  make vndh

### Build oneKpaq target:
  make okp

### Build all three targets:
  make all

Binaries are dropped in bin
