# language: Python, file: proxy_autoupdate.py
# *szybki proxy checker — 500 watkow, cicha konsola, progress bar*
# *uruchomienie: python updater.py*

import urllib.request
import socket
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

ZRODLA = [
    'https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks5.txt',
    'https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks5.txt',
    'https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt',
    'https://raw.githubusercontent.com/zloi-user/hideip.me/main/socks5.txt',
    'https://raw.githubusercontent.com/roosterkid/openproxylist/main/SOCKS5_RAW.txt',
    'https://raw.githubusercontent.com/prxchk/proxy-list/main/socks5.txt',
]

SCIEZKA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'proxies.txt')
SCIEZKA_DOBRE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'proxies-dobre.txt')
TEST_HOST = '1.1.1.1'
TEST_PORT = 443
TIMEOUT = 2.5          # krótszy timeout = szybciej
MAX_WATKOW = 500       # 500 równoległych = dużo szybciej
PROGRESS_COOLDOWN = 0.3

def pobierz_zrodla():
    wszystkie = set()
    for url in ZRODLA:
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=10) as r:
                for l in r.read().decode('utf-8', errors='ignore').splitlines():
                    l = l.strip()
                    if l and ':' in l and not l.startswith('#'):
                        wszystkie.add(l)
        except Exception:
            pass
    return list(wszystkie)

def testuj(linia):
    try:
        ip, port = linia.rsplit(':', 1)
        port = int(port)
        if port < 1 or port > 65535:
            return None
    except Exception:
        return None

    s = None
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(TIMEOUT)
        s.connect((ip, port))
        s.sendall(b'\x05\x01\x00')
        odp = s.recv(2)
        if len(odp) < 2 or odp[1] != 0x00:
            return None
        s.sendall(b'\x05\x01\x00\x01' + socket.inet_aton(TEST_HOST) + TEST_PORT.to_bytes(2, 'big'))
        odp = s.recv(10)
        if len(odp) < 2 or odp[1] != 0x00:
            return None
        return linia
    except Exception:
        return None
    finally:
        if s:
            try: s.close()
            except: pass

def main():
    print('[+] Szybki proxy checker')
    print('[i] Pobieram zrodla...')
    start = time.time()
    wszystkie = pobierz_zrodla()
    print(f'[i] Zebrano {len(wszystkie)} unikalnych proxy w {time.time()-start:.1f}s')

    if not wszystkie:
        print('[!] Nie udalo sie pobrac zadnych')
        return

    print(f'[i] Testuje (watki: {MAX_WATKOW}, timeout: {TIMEOUT}s)')
    start = time.time()
    dobre = []
    zle = 0
    licznik = 0
    ostatni_update = 0

    with ThreadPoolExecutor(max_workers=MAX_WATKOW) as ex:
        futures = [ex.submit(testuj, l) for l in wszystkie]
        for f in as_completed(futures):
            licznik += 1
            r = f.result()
            if r:
                dobre.append(r)
                print(f'\n[OK {len(dobre):4d}] {r}')
            else:
                zle += 1

            # progress bar co 0.3s
            teraz = time.time()
            if teraz - ostatni_update > PROGRESS_COOLDOWN:
                procent = licznik / len(wszystkie) * 100
                pasek_dl = 40
                wypelnione = int(pasek_dl * procent / 100)
                pasek = '=' * wypelnione + '-' * (pasek_dl - wypelnione)
                sys.stdout.write(f'\r[{pasek}] {licznik}/{len(wszystkie)} ({procent:.0f}%) OK:{len(dobre)} BAD:{zle}')
                sys.stdout.flush()
                ostatni_update = teraz

    czas = time.time() - start
    print(f'\n')
    print(f'[+] Zakonczono w {czas:.1f}s ({len(wszystkie)/czas:.0f} proxy/s)')
    print(f'[+] Dziala: {len(dobre)} / {len(wszystkie)}')

    if dobre:
        with open(SCIEZKA, 'w', encoding='utf-8') as f:
            f.write('\n'.join(dobre))
        with open(SCIEZKA_DOBRE, 'w', encoding='utf-8') as f:
            f.write('\n'.join(dobre))
        print(f'[+] Zapisano {len(dobre)} do:')
        print(f'    {SCIEZKA}')
        print(f'    {SCIEZKA_DOBRE}')
        print('[i] Restart bota aby przeladowal proxy')
    else:
        print('[!] Zadne proxy nie dziala')

if __name__ == '__main__':
    main()