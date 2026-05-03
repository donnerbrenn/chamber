#ifndef DEF_H_
#define DEF_H_

/* --- Basismakros --- */
#define __STR_HELPER(x) #x
#define STRINGIFY(x) __STR_HELPER(x)

#define likely(x) __builtin_expect(!!(x), 1)
#define unlikely(x) __builtin_expect(!!(x), 0)

/* --- Inlining-Kontrolle --- */
/* Wir erzwingen Inlining fast überall, um die Entropie für OneKpaq zu glätten
 */
#define force_inline __attribute__((__always_inline__)) static inline
#define never_inline __attribute__((__noinline__))

#ifndef __cplusplus
#define auto __auto_type
#endif

#define SYSCALL_FUNC force_inline

/* --- Register- & Speicher-Hacks --- */
#define MEMORY_BARRIER() asm volatile("" : : : "memory")

/* Erlaubt dem Compiler, ein "schmutziges" Register zu nutzen statt zu nullen */
#define DONT_CARE(t)                                                           \
  ({                                                                           \
    t __r;                                                                     \
    asm volatile("" : "=r"(__r));                                              \
    __r;                                                                       \
  })

#ifndef offsetof
#define offsetof(type, member) __builtin_offsetof(type, member)
#endif

/* --- Sicherer Bit-Cast --- */
/* Verhindert implizite Aufrufe von __fixsfdi oder __floatdisf (libgcc),
   die den Stub massiv aufblähen würden. Nur reines Bit-Shuffling. */
#define bit_cast(Tto, x)                                                       \
  ({                                                                           \
    union {                                                                    \
      __typeof(x) f;                                                           \
      Tto t;                                                                   \
    } __u;                                                                     \
    __u.f = (x);                                                               \
    __u.t;                                                                     \
  })

/* --- Konstanten-Check --- */
#define __is_constexpr(x)                                                      \
  (sizeof(int) == sizeof(*(8 ? ((void *)((long)(x) * 0l)) : (int *)8)))

#endif /* DEF_H_ */
