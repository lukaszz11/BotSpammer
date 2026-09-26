# language: Python, file: proxy_checker.py
# *testuje proxy z proxies.txt, zapisuje dzialajace do proxies-dobre.txt*
# *uruchomienie: python tools/proxy_checker.py*

import socket
import time
import sys
import os
from concurrent.futures import ThreadPoolExecutor, as_completed

SCIEZKA_PROXY = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'proxies.txt')
SCIEZKA_DOBRE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'proxies-dobre.txt')
TEST_HOST = '1.1.1.1'
TEST_PORT = 443
TIMEOUT = 3
MAX_WATKOW = 300

def testuj(linia):
    linia = linia.strip()
    if not linia or linia.startswith('#'):
        return None
    try:
        ip, port = linia.rsplit(':', 1)
        port = int(port)
    except:
        return None
    s = None
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(TIMEOUT)
        s.connect((ip, port))
        s.sendall(b'\x05\x01\x00')
        odp = s.recv(2)
        if len(odp) < 2 or odp[0] != 0x05 or odp[1] != 0x00:
            return None
        s.sendall(b'\x05\x01\x00\x01' + socket.inet_aton(TEST_HOST) + TEST_PORT.to_bytes(2, 'big'))
        odp = s.recv(10)
        if len(odp) < 2 or odp[1] != 0x00:
            return None
        return linia
    except:
        return None
    finally:
        if s:
            try: s.close()
            except: pass

def main():
    if not os.path.exists(SCIEZKA_PROXY):
        print(f'[!] Brak pliku: {SCIEZKA_PROXY}')
        print(f'[i] Pobierz najpierw proxy: python tools/pobierz_proxy.py')
        return

    with open(SCIEZKA_PROXY, 'r', encoding='utf-8', errors='ignore') as f:
        linie = [l.strip() for l in f if l.strip() and not l.strip().startswith('#')]

    if not linie:
        print('[!] proxies.txt jest pusty')
        print('[i] Pobierz nowe: python tools/pobierz_proxy.py')
        return

    print(f'[i] Testuje {len(linie)} proxy (watki: {MAX_WATKOW}, timeout: {TIMEOUT}s)')
    print('')

    start = time.time()
    dobre = []
    zle = 0
    licznik = 0
    ostatni = 0

    with ThreadPoolExecutor(max_workers=MAX_WATKOW) as ex:
        futures = [ex.submit(testuj, l) for l in linie]
        for f in as_completed(futures):
            licznik += 1
            r = f.result()
            if r:
                dobre.append(r)
                print(f'\n[OK  {len(dobre):4d}] {r}')
            else:
                zle += 1

            teraz = time.time()
            if teraz - ostatni > 0.3:
                proc = licznik / len(linie) * 100
                pasek_dl = 40
                wyp = int(pasek_dl * proc / 100)
                pasek = '=' * wyp + '-' * (pasek_dl - wyp)
                sys.stdout.write(f'\r[{pasek}] {licznik}/{len(linie)} ({proc:.0f}%) OK:{len(dobre)} BAD:{zle}')
                sys.stdout.flush()
                ostatni = teraz

    czas = time.time() - start
    print('')
    print('')
    print(f'[+] Zakonczono w {czas:.1f}s')
    print(f'[+] Dziala: {len(dobre)} / {len(linie)}')
    print(f'[x] Martwe: {zle}')

    if dobre:
        with open(SCIEZKA_DOBRE, 'w', encoding='utf-8') as f:
            f.write('\n'.join(dobre))
        print(f'[+] Zapisano do: {SCIEZKA_DOBRE}')
        print(f'[i] Podmien proxies.txt:')
        print(f'    copy proxies-dobre.txt proxies.txt')
    else:
        print('[!] Zadne proxy nie dziala')
        print('[i] Pobierz nowa liste: python tools/pobierz_proxy.py')

if __name__ == '__main__':
    main()