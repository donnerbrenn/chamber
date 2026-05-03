TARGET=smol.okp
BACKUP=backup


smol.okp: uncompressed clean
	./onekpaq.py 3 1 5 7 uncompressed $@

all: $(TARGET)

clean:
	-rm $(TARGET)

clearcache:
	-rm onekpaq_context.cache

backupcache:
	cp onekpaq_context.cache $(BACKUP)

restorecache:
	cp $(BACKUP) onekpaq_context.cache

rebuild: clearcache clean all
