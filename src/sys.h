#ifndef SYS_H_
#define SYS_H_

#include <stddef.h>
#include <sys/types.h>

/* --- Konfiguration --- */
#define force_inline __attribute__((always_inline)) inline
#define SYSCALL_FUNC static force_inline
#define STRINGIFY(x) #x
#define TOSTRING(x) STRINGIFY(x)

#ifndef AT_EMPTY_PATH
#define AT_EMPTY_PATH 0x1000
#endif

/* --- x86_64 Syscall-Interface --- */
#if defined(__x86_64__)
#define SYS_syscall0(num)                                                      \
  ({                                                                           \
    register long rax asm("rax") = num;                                        \
    asm volatile("syscall" : "+r"(rax) : : "rcx", "r11", "memory");            \
    rax;                                                                       \
  })

#define SYS_syscall1(num, a)                                                   \
  ({                                                                           \
    register long rax asm("rax") = num;                                        \
    asm volatile("syscall" : "+r"(rax) : "D"(a) : "rcx", "r11", "memory");     \
    rax;                                                                       \
  })

#define SYS_syscall2(num, a, b)                                                \
  ({                                                                           \
    register long rax asm("rax") = num;                                        \
    asm volatile("syscall"                                                     \
                 : "+r"(rax)                                                   \
                 : "D"(a), "S"(b)                                              \
                 : "rcx", "r11", "memory");                                    \
    rax;                                                                       \
  })

#define SYS_syscall3(num, a, b, c)                                             \
  ({                                                                           \
    register long rax asm("rax") = num;                                        \
    asm volatile("syscall"                                                     \
                 : "+r"(rax)                                                   \
                 : "D"(a), "S"(b), "d"(c)                                      \
                 : "rcx", "r11", "memory");                                    \
    rax;                                                                       \
  })

#define SYS_syscall5(num, a, b, c, d, e)                                       \
  ({                                                                           \
    register long rax asm("rax") = num;                                        \
    register long r10 asm("r10") = (long)d;                                    \
    register long r8 asm("r8") = (long)e;                                      \
    asm volatile("syscall"                                                     \
                 : "+r"(rax)                                                   \
                 : "D"(a), "S"(b), "d"(c), "r"(r10), "r"(r8)                   \
                 : "rcx", "r11", "memory");                                    \
    rax;                                                                       \
  })

/* --- i386 Syscall-Interface (mit push/pop Byte-Optimization) --- */
#elif defined(__i386__)
#define SYS_ASM_CALL "int $0x80"

#define SYS_syscall_asm(num, regs)                                             \
  ({                                                                           \
    register long eax;                                                         \
    if (num < 128)                                                             \
      asm volatile("push %1\npop %%eax\n" SYS_ASM_CALL                         \
                   : "=a"(eax)                                                 \
                   : "i"(num)regs                                              \
                   : "memory");                                                \
    else                                                                       \
      asm volatile("mov %1, %%eax\n" SYS_ASM_CALL                              \
                   : "=a"(eax)                                                 \
                   : "i"(num)regs                                              \
                   : "memory");                                                \
    eax;                                                                       \
  })

#define SYS_syscall0(num) SYS_syscall_asm(num, )
#define SYS_syscall1(num, a) SYS_syscall_asm(num, : "b"(a))
#define SYS_syscall2(num, a, b) SYS_syscall_asm(num, : "b"(a), "c"(b))
#define SYS_syscall3(num, a, b, c)                                             \
  SYS_syscall_asm(num, : "b"(a), "c"(b), "d"(c))
#define SYS_syscall5(num, a, b, c, d, e)                                       \
  ({                                                                           \
    register long eax;                                                         \
    asm volatile("push %%ebp\nmov %6, %%ebp\n" SYS_ASM_CALL "\npop %%ebp"      \
                 : "=a"(eax)                                                   \
                 : "a"(num), "b"(a), "c"(b), "d"(c), "S"(d), "D"(e)            \
                 : "memory");                                                  \
    eax;                                                                       \
  })
#endif

/* --- Syscall Nummern (Kompakt-Mapping) --- */
#ifdef __x86_64__
#define NR_write 1
#define NR_exit_group 231
#define NR_memfd_create 319
#define NR_execveat 322
#define NR_brk 12
#else
#define NR_write 4
#define NR_exit_group 252
#define NR_memfd_create 356
#define NR_execveat 358
#define NR_brk 45
#endif

/* --- Minimale Wrapper-Sektion --- */

SYSCALL_FUNC void SYS_exit_group(int status) {
  SYS_syscall1(NR_exit_group, status);
  __builtin_unreachable();
}

SYSCALL_FUNC ssize_t SYS_write(int fd, const void *buf, size_t count) {
  return (ssize_t)SYS_syscall3(NR_write, fd, buf, count);
}

SYSCALL_FUNC int SYS_memfd_create(const char *name, unsigned int flags) {
  return (int)SYS_syscall2(NR_memfd_create, name, flags);
}

SYSCALL_FUNC void SYS_execveat(int dirfd, const char *path, char *const argv[],
                               char *const envp[], int flags) {
  SYS_syscall5(NR_execveat, dirfd, path, argv, envp, flags);
  __builtin_unreachable();
}

SYSCALL_FUNC void *SYS_brk(void *addr) {
  return (void *)SYS_syscall1(NR_brk, addr);
}

/* Hilfsfunktion für Breakpoints im Debug */
SYSCALL_FUNC void SYS_break(void) { asm volatile("int3"); }

#endif /* SYS_H_ */
