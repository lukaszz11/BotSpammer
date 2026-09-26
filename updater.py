# language: Python, file: proxy_autoupdate.py
# *pobiera swieze proxy, testuje, zapisuje dzialajace do proxies.txt*
# *uruchomienie: python proxy_autoupdate.py*

import urllib.request
import socket
import os
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

ZRODLA = [
    'https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks5.txt',
    'https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks5.txt',
    'https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt',
]

SCIEZKA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'proxies.txt')
TEST_HOST = '1.1.1.1'
TEST_PORT = 443
TIMEOUT = 4
MAX_WATKOW = 200

def pobierz_zrodla():
    wszystkie = set()
    for url in ZRODLA:
        try:
            print(f'[i] Pobieram {url}')
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=15) as r:
                for l in r.read().decode('utf-8', errors='ignore').splitlines():
                    l = l.strip()
                    if l and ':' in l and not l.startswith('#'):
                        wszystkie.add(l)
        except Exception as e:
            print(f'[!] Blad {url}: {e}')
    return list(wszystkie)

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
        if len(odp) < 2 or odp[1] != 0x00:
            s.close(); return None
        s.sendall(b'\x05\x01\x00\x01' + socket.inet_aton(TEST_HOST) + TEST_PORT.to_bytes(2, 'big'))
        odp = s.recv(10)
        if len(odp) < 2 or odp[1] != 0x00:
            s.close(); return None
        s.close(); return linia
    except Exception:
        if s:
            try: s.close()
            except: pass
        return None

def main():
    print('[+] Proxy auto-update')
    wszystkie = pobierz_zrodla()
    print(f'[i] Zebrano {len(wszystkie)} unikalnych proxy')
    if not wszystkie:
        print('[!] Nie udalo sie pobrac zadnych')
        return
    print(f'[i] Testuje (watki: {MAX_WATKOW}, timeout: {TIMEOUT}s)...')
    dobre = []
    with ThreadPoolExecutor(max_workers=MAX_WATKOW) as ex:
        for f in as_completed([ex.submit(testuj, l) for l in wszystkie]):
            r = f.result()
            if r:
                dobre.append(r)
                print(f'[OK {len(dobre):4d}] {r}')
    print(f'\n[+] Dziala: {len(dobre)} / {len(wszystkie)}')
    if dobre:
        with open(SCIEZKA, 'w', encoding='utf-8') as f:
            f.write('\n'.join(dobre))
        print(f'[+] Zapisano do {SCIEZKA}')
        print('[i] Restart bota aby przeladowal proxy')

if __name__ == '__main__':
    main()