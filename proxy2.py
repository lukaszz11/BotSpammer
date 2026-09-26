# language: Python, file: updater.py
# *pobiera swieze proxy z wielu zrodel, testuje, zapisuje dzialajace do proxies.txt*
# *uruchomienie: python tools/updater.py*

import urllib.request
import socket
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

# ============================================================
# ZRODLA PROXY SOCKS5
# ============================================================
ZRODLA = [
    'https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks5.txt',
    'https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks5.txt',
    'https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt',
    'https://raw.githubusercontent.com/zloi-user/hideip.me/main/socks5.txt',
    'https://raw.githubusercontent.com/roosterkid/openproxylist/main/SOCKS5_RAW.txt',
    'https://raw.githubusercontent.com/prxchk/proxy-list/main/socks5.txt',
]

# ============================================================
# USTAWIENIA
# ============================================================
SCIEZKA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'proxies.txt')
SCIEZKA_TEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'proxies-wszystkie.txt')
TEST_HOST = '1.1.1.1'
TEST_PORT = 443
TIMEOUT = 3
MAX_WATKOW = 300
MIN_DOBRYCH = 3

# ============================================================
# POBIERANIE
# ============================================================
def pobierz_zrodla():
    wszystkie = set()
    for url in ZRODLA:
        try:
            print(f'[i] Pobieram {url}')
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=15) as r:
                tresc = r.read().decode('utf-8', errors='ignore')
                dodane = 0
                for l in tresc.splitlines():
                    l = l.strip()
                    if l and ':' in l and not l.startswith('#'):
                        try:
                            ip, port = l.rsplit(':', 1)
                            port = int(port)
                            if 1 <= port <= 65535:
                                wszystkie.add(l)
                                dodane += 1
                        except Exception:
                            pass
                print(f'    [+{dodane}] dodane')
        except Exception as e:
            print(f'[!] Blad {url}: {e}')
    return list(wszystkie)

# ============================================================
# TEST
# ============================================================
def testuj(linia):
    try:
        ip, port = linia.rsplit(':', 1)
        port = int(port)
    except Exception:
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
    except Exception:
        return None
    finally:
        if s:
            try: s.close()
            except: pass

# ============================================================
# MAIN
# ============================================================
def main():
    print('=' * 60)
    print('  PROXY UPDATER')
    print('=' * 60)
    print('')

    # 1. Pobierz
    print('[1/3] Pobieram proxy z {len} zrodel...'.format(len=len(ZRODLA)))
    start = time.time()
    wszystkie = pobierz_zrodla()
    print(f'[i] Zebrano {len(wszystkie)} unikalnych w {time.time()-start:.1f}s')

    if not wszystkie:
        print('[!] Nie udalo sie pobrac zadnych proxy')
        print('[i] Sprawdz internet albo sprobuj za chwile')
        return

    # backup
    try:
        with open(SCIEZKA_TEST, 'w', encoding='utf-8') as f:
            f.write('\n'.join(sorted(wszystkie)))
        print(f'[i] Backup wszystkich: {SCIEZKA_TEST}')
    except Exception:
        pass

    # 2. Testuj
    print('')
    print(f'[2/3] Testuje {len(wszystkie)} proxy (watki: {MAX_WATKOW}, timeout: {TIMEOUT}s)')
    start = time.time()
    dobre = []
    zle = 0
    licznik = 0
    ostatni = 0

    with ThreadPoolExecutor(max_workers=MAX_WATKOW) as ex:
        futures = [ex.submit(testuj, l) for l in wszystkie]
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
                proc = licznik / len(wszystkie) * 100
                pasek_dl = 40
                wyp = int(pasek_dl * proc / 100)
                pasek = '=' * wyp + '-' * (pasek_dl - wyp)
                sys.stdout.write(f'\r[{pasek}] {licznik}/{len(wszystkie)} ({proc:.0f}%) OK:{len(dobre)} BAD:{zle}')
                sys.stdout.flush()
                ostatni = teraz

    czas = time.time() - start
    print('')
    print(f'[i] Test: {czas:.1f}s')

    # 3. Zapisz
    print('')
    print(f'[3/3] Zapisuje do proxies.txt...')
    if dobre:
        with open(SCIEZKA, 'w', encoding='utf-8') as f:
            f.write('\n'.join(dobre))
        print(f'[+] Zapisano {len(dobre)} proxy')
        print(f'[+] Plik: {SCIEZKA}')
    else:
        print(f'[!] Zadne proxy nie dziala')
        print(f'[i] Sprobuj ponownie za 5 minut')
        return

    # podsumowanie
    print('')
    print('=' * 60)
    print(f'  GOTOWE! Dziala: {len(dobre)} / {len(wszystkie)}')
    print(f'  Uruchom bota: node bot5-3.js')
    print(f'  W menu: 11 (PROXY) -> 3 (przeladuj) -> 1 (wlacz)')
    print('=' * 60)

if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        print('\n[!] Przerwano przez uzytkownika')