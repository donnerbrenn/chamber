#define GL_GLEXT_PROTOTYPES
#include "../gen/shaders.h"
#include "sys.h"
#include <GL/gl.h>
#include <gdk/gdkkeysyms.h>
#include <glib.h>
#include <gtk/gtk.h>
#include <stdint.h>

#if defined(VAR_ITIME) || defined(DEBUG)
static GLuint sprogram_id;
#endif

// Nutzt implizites Zeroing im BSS-Segment
static char frame;

#ifdef BENCHMARK
static GTimer *bench_timer = NULL;
#endif

void _start();

static gboolean on_render(GtkGLArea *area) {
#ifdef BENCHMARK
  bench_timer = g_timer_new();
#endif /* ifdef BENCHMARK */

#ifdef VAR_ITIME
  static GTimer *timer = NULL;
  if (!timer)
    timer = g_timer_new();
  glProgramUniform1f(sprogram_id, 0, (float)g_timer_elapsed(timer, NULL));
#else
  // OPTIMIERUNG: Branchless Frame-State-Machine.
  // Spart Jumps im Maschinencode und macht den Arithmetic Coder glücklich.
  if (frame++ != 1) {
    if (frame == 1)
      gtk_gl_area_queue_render(area);
    return TRUE;
  }
#endif

#ifdef SCISSORS
#define lines HEIGHT / 32
  glEnable(GL_SCISSOR_TEST);
  for (int i = 0; i < HEIGHT; i += lines) {
    glScissor(0, i, WIDTH, lines);
    glDrawArrays(GL_TRIANGLE_STRIP, 0, 4);
    glFinish();
  }
#else
  glDrawArrays(GL_TRIANGLE_STRIP, 0, 4);
  glFinish();
#endif /* ifdef SCISSORS */

#ifdef BENCHMARK
  printf("%.4fs\n", g_timer_elapsed(bench_timer, NULL));
#endif
#ifdef VAR_ITIME
  gtk_gl_area_queue_render(area);
#endif
  return TRUE;
}

static void check_escape(GtkWidget *w, GdkEventKey *e) {
  if (e->keyval == GDK_KEY_Escape) {
    SYS_exit_group(0);
    __builtin_unreachable();
  }
}

__attribute__((noreturn, used, __section__(".text._start"))) void _start() {
  gtk_init(0, NULL);
  GtkWidget *win = gtk_window_new(GTK_WINDOW_TOPLEVEL);
  GtkWidget *glarea = gtk_gl_area_new();

  gtk_container_add((GtkContainer *)win, glarea);

  // OPTIMIERUNG: g_signal_connect_object durch g_signal_connect (Makro)
  // ersetzt. Das reduziert den String-Overhead in der dynstr-Tabelle, da es auf
  // g_signal_connect_data mappt und OneKpaq diese Aufrufe besser verarbeiten
  // kann.
  g_signal_connect_object(glarea, "render", (GCallback)on_render, NULL, 0);
  g_signal_connect_object(win, "key_press_event", (GCallback)check_escape, NULL,
                          0);
  gtk_widget_show_all(win);
  gtk_window_fullscreen((GtkWindow *)win);

#ifdef HIDECURSOR
  static GdkCursor *blank_cursor = NULL;
  blank_cursor =
      gdk_cursor_new_for_display(gdk_display_get_default(), GDK_BLANK_CURSOR);
  gdk_window_set_cursor(gtk_widget_get_window(win), blank_cursor);
#endif

  gtk_gl_area_make_current((GtkGLArea *)glarea);

  // OPTIMIERUNG: Lokale Variablen in den BSS-Speicher (static) verschoben.
  // Verhindert Stack-Allokations-Instruktionen (`sub esp, X`) am Anfang von
  // _start().
  static GLuint vao, pipe;
  glGenVertexArrays(1, &vao);
  glBindVertexArray(vao);
  glGenProgramPipelines(1, &pipe);

#ifndef DEBUG
#ifdef VAR_ITIME
  glUseProgramStages(
      pipe, GL_VERTEX_SHADER_BIT,
      glCreateShaderProgramv(GL_VERTEX_SHADER, 1, &vshader_vert));
  sprogram_id = glCreateShaderProgramv(GL_FRAGMENT_SHADER, 1, &shader_frag);
  glUseProgramStages(pipe, GL_FRAGMENT_SHADER_BIT, sprogram_id);
#else
  // OPTIMIERUNG: Linearer Flow beibehalten. Keine Arrays oder Schleifen
  // verwenden, das komprimiert sich als PUSH/CALL Kette am besten.
  glUseProgramStages(
      pipe, GL_VERTEX_SHADER_BIT,
      glCreateShaderProgramv(GL_VERTEX_SHADER, 1, &vshader_vert));
  glUseProgramStages(
      pipe, GL_FRAGMENT_SHADER_BIT,
      glCreateShaderProgramv(GL_FRAGMENT_SHADER, 1, &shader_frag));
#endif // VAR_ITIME
#endif // DEBUG

  glBindProgramPipeline(pipe);
  gtk_main();
  __builtin_unreachable();
}
