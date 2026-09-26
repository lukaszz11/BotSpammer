# language: Python, file: serverinfo.py
# *MC Server Info — kolorowe menu, port, SRV, pelne info*
# *uruchomienie: python serverinfo.py*
# *wymaga: pip install mcstatus dnspython*

import sys
import os
import base64
import time
import signal

# ============================================================
# KOLORY ANSI
# ============================================================
class C:
    RESET = '\033[0m'
    BOLD = '\033[1m'
    DIM = '\033[2m'
    RED = '\033[31m'
    GREEN = '\033[32m'
    YELLOW = '\033[33m'
    BLUE = '\033[34m'
    MAGENTA = '\033[35m'
    CYAN = '\033[36m'
    GRAY = '\033[90m'
    BR_RED = '\033[91m'
    BR_GREEN = '\033[92m'
    BR_YELLOW = '\033[93m'
    BR_BLUE = '\033[94m'
    BR_MAGENTA = '\033[95m'
    BR_CYAN = '\033[96m'

# Windows: wlacz kolory ANSI
if os.name == 'nt':
    try:
        os.system('')
        import ctypes
        kernel32 = ctypes.windll.kernel32
        kernel32.SetConsoleMode(kernel32.GetStdHandle(-11), 7)
    except Exception:
        pass

# Import mcstatus
try:
    from mcstatus import JavaServer
except ImportError:
    print('\033[31m[!] Brakuje mcstatus. Zainstaluj: pip install mcstatus dnspython\033[0m')
    input('Nacisnij Enter...')
    sys.exit(1)

# Ctrl+C
def handler(sig, frame):
    print(f'\n{C.BR_MAGENTA}  Zamykam...{C.RESET}')
    sys.exit(0)
signal.signal(signal.SIGINT, handler)

# ============================================================
# NARZEDZIA
# ============================================================
def linia(znak='=', dlugosc=70, kolor=C.CYAN):
    return kolor + znak * dlugosc + C.RESET

def naglowek(tekst, znak='='):
    print('')
    print(linia(znak, 70, C.CYAN))
    print(f'{C.BOLD}{C.BR_CYAN}  {tekst}{C.RESET}')
    print(linia(znak, 70, C.CYAN))

def czysc():
    os.system('cls' if os.name == 'nt' else 'clear')

def rozbij_adres(adres):
    adres = adres.strip()
    if ':' in adres:
        czesci = adres.rsplit(':', 1)
        try:
            return czesci[0], int(czesci[1])
        except ValueError:
            return adres, 25565
    return adres, 25565

def rozwiaz_srv(host):
    """Zwraca (host, port, zrodlo) — zrodlo to 'SRV' albo 'domyslny'."""
    try:
        import dns.resolver
        answers = dns.resolver.resolve('_minecraft._tcp.' + host, 'SRV')
        for rdata in answers:
            return str(rdata.target).rstrip('.'), rdata.port, 'SRV'
    except ImportError:
        return host, 25565, 'domyslny (brak dnspython)'
    except Exception:
        pass
    return host, 25565, 'domyslny'

def kolor_ping(ping):
    if ping < 50: return C.BR_GREEN
    if ping < 150: return C.BR_YELLOW
    return C.BR_RED

def kolor_gracze(procent):
    if procent < 50: return C.BR_GREEN
    if procent < 85: return C.BR_YELLOW
    return C.BR_RED

# ============================================================
# POKAZ INFO O SERWERZE
# ============================================================
def pokaz_status(adres):
    naglowek('LACZE Z SERWEREM...', '-')
    print(f'  {C.YELLOW}[i]{C.RESET} Adres podany: {C.BR_CYAN}{adres}{C.RESET}')

    host, port = rozbij_adres(adres)
    zrodlo = 'podany'

    # jesli port byl domyslny — probuj SRV
    if port == 25565:
        host, port, zrodlo = rozwiaz_srv(host)

    adres_pelny = f'{host}:{port}'
    print(f'  {C.GREEN}[+]{C.RESET} Uzywam: {C.BR_CYAN}{adres_pelny}{C.RESET} {C.GRAY}(port: {zrodlo}){C.RESET}')
    print('')

    try:
        server = JavaServer.lookup(adres_pelny, timeout=8)
    except Exception as e:
        print(f'  {C.RED}[x] Blad adresu: {e}{C.RESET}')
        return

    try:
        status = server.status()
    except Exception as e:
        print(f'  {C.RED}[x] Nie mozna pobrac statusu: {e}{C.RESET}')
        print(f'  {C.YELLOW}[i]{C.RESET} Serwer moze byc offline albo port {port} zamkniety')
        return

    # MOTD
    motd_tekst = ''
    if isinstance(status.description, dict):
        if 'text' in status.description:
            motd_tekst = status.description['text']
        elif 'extra' in status.description:
            for part in status.description['extra']:
                if isinstance(part, dict) and 'text' in part:
                    motd_tekst += part['text']
    else:
        motd_tekst = str(status.description)

    naglowek(f'INFO O SERWERZE  -  {adres_pelny}')

    print(f'  {C.BOLD}{C.BR_YELLOW}MOTD:{C.RESET} {motd_tekst}')
    print('')

    ping = round(status.latency, 1)
    online = status.players.online
    max_g = status.players.max
    procent = (online / max_g * 100) if max_g > 0 else 0

    kp = kolor_ping(ping)
    kg = kolor_gracze(procent)

    print(f'  {C.CYAN}Host{C.RESET}:         {C.BR_CYAN}{host}{C.RESET}')
    print(f'  {C.CYAN}Port{C.RESET}:         {C.BR_CYAN}{port}{C.RESET} {C.GRAY}({zrodlo}){C.RESET}')
    print(f'  {C.CYAN}Wersja{C.RESET}:       {C.BR_CYAN}{status.version.name}{C.RESET}')
    print(f'  {C.CYAN}Protokol{C.RESET}:     {C.GRAY}{status.version.protocol}{C.RESET}')
    print(f'  {C.CYAN}Graczy{C.RESET}:       {kg}{online} / {max_g}{C.RESET} {C.GRAY}({procent:.1f}%){C.RESET}')
    print(f'  {C.CYAN}Ping{C.RESET}:         {kp}{ping} ms{C.RESET}')
    print('')

    # Query — pluginy, lista graczy
    try:
        query = server.query()
        naglowek('SZCZEGOLY (Query)', '-')
        if hasattr(query, 'software'):
            print(f'  {C.CYAN}Software{C.RESET}:     {C.BR_CYAN}{query.software.brand} {query.software.version}{C.RESET}')
            if query.software.plugins:
                print(f'  {C.CYAN}Plugins{C.RESET}:      {C.BR_MAGENTA}{len(query.software.plugins)}{C.RESET}')
                for p in query.software.plugins:
                    print(f'      {C.GRAY}-{C.RESET} {p}')
        if hasattr(query, 'map'):
            print(f'  {C.CYAN}Map{C.RESET}:          {C.BR_CYAN}{query.map}{C.RESET}')
        print('')
        if query.players.names:
            print(f'  {C.BOLD}{C.BR_GREEN}Gracze online ({len(query.players.names)}):{C.RESET}')
            for nick in query.players.names:
                print(f'      {C.BR_GREEN}*{C.RESET} {nick}')
        else:
            print(f'  {C.GRAY}Gracze online: (brak){C.RESET}')
        print('')
    except Exception:
        # wiele serwerow nie ma Query — to normalne
        pass

    # Ikona
    if hasattr(status, 'icon') and status.icon:
        try:
            data = status.icon.split(',')[1] if ',' in status.icon else status.icon
            with open('serwer-ikona.png', 'wb') as f:
                f.write(base64.b64decode(data))
            print(f'  {C.GREEN}[+]{C.RESET} Ikona zapisana: {C.BR_CYAN}serwer-ikona.png{C.RESET}')
        except Exception:
            pass

    print('')
    print(linia('=', 70, C.CYAN))

# ============================================================
# ZAPIS DO PLIKU
# ============================================================
def zapisz_do_pliku(adres):
    print(f'  {C.CYAN}[i] Lacze z {adres}...{C.RESET}')
    try:
        host, port = rozbij_adres(adres)
        zrodlo = 'podany'
        if port == 25565:
            host, port, zrodlo = rozwiaz_srv(host)
        server = JavaServer.lookup(f'{host}:{port}', timeout=8)
        status = server.status()
        with open('serverinfo.txt', 'w', encoding='utf-8') as f:
            f.write(f'Adres: {adres}\n')
            f.write(f'Host: {host}\n')
            f.write(f'Port: {port} ({zrodlo})\n')
            f.write(f'Wersja: {status.version.name}\n')
            f.write(f'Protokol: {status.version.protocol}\n')
            f.write(f'Graczy: {status.players.online}/{status.players.max}\n')
            f.write(f'Ping: {round(status.latency, 1)} ms\n')
            f.write(f'MOTD: {status.description}\n')
            f.write(f'Data: {time.strftime("%Y-%m-%d %H:%M:%S")}\n')
        print(f'  {C.GREEN}[+] Zapisano do serverinfo.txt{C.RESET}')
    except Exception as e:
        print(f'  {C.RED}[x] Blad: {e}{C.RESET}')

# ============================================================
# MENU
# ============================================================
def pokaz_menu():
    czysc()
    print('')
    print(linia('=', 70, C.BR_MAGENTA))
    print(f'{C.BOLD}{C.BR_MAGENTA}   MC SERVER INFO{C.RESET}  {C.GRAY}|{C.RESET}  {C.MAGENTA}Autor: lukaszz11{C.RESET}  {C.GRAY}|{C.RESET}  {C.MAGENTA}Discord: lukaszz11{C.RESET}')
    print(linia('=', 70, C.BR_MAGENTA))
    print('')
    print(f'  {C.BR_GREEN}1.{C.RESET} Sprawdz serwer {C.GRAY}(IP lub domena — SRV wykryje port){C.RESET}')
    print(f'  {C.BR_GREEN}2.{C.RESET} Sprawdz serwer z portem {C.GRAY}(IP:port){C.RESET}')
    print(f'  {C.BR_GREEN}3.{C.RESET} Lista popularnych serwerow')
    print(f'  {C.BR_GREEN}4.{C.RESET} Zapisz info do pliku {C.GRAY}(serverinfo.txt){C.RESET}')
    print(f'  {C.BR_GREEN}5.{C.RESET} Sprawdz kilka IP naraz {C.GRAY}(oddzielone przecinkiem){C.RESET}')
    print(f'  {C.BR_GREEN}0.{C.RESET} Wyjscie')
    print('')
    print(linia('-', 70, C.GRAY))
    print('')

def menu():
    while True:
        try:
            pokaz_menu()
            wybor = input(f'{C.BR_CYAN}  Wybor: {C.RESET}').strip()

            if wybor == '1':
                ip = input(f'{C.CYAN}  Podaj IP lub domene: {C.RESET}').strip()
                if ip:
                    pokaz_status(ip)
                input(f'\n{C.GRAY}  [Enter aby wrocic]{C.RESET}')

            elif wybor == '2':
                ip = input(f'{C.CYAN}  Podaj IP:port: {C.RESET}').strip()
                if ip:
                    pokaz_status(ip)
                input(f'\n{C.GRAY}  [Enter aby wrocic]{C.RESET}')

            elif wybor == '3':
                popularne = [
                    ('donutffa.cldly.gg:27973', 'DonutFFA'),
                    ('hypixel.net', 'Hypixel'),
                    ('play.cubecraft.net', 'CubeCraft'),
                    ('play.minemen.club', 'MineMen'),
                    ('mc.hypixel.net', 'Hypixel (SRV)'),
                ]
                for adres, nazwa in popularne:
                    print(f'\n{C.BOLD}{C.BR_YELLOW}>>> {nazwa} ({adres}){C.RESET}')
                    pokaz_status(adres)
                input(f'\n{C.GRAY}  [Enter aby wrocic]{C.RESET}')

            elif wybor == '4':
                ip = input(f'{C.CYAN}  Podaj IP do zapisu: {C.RESET}').strip()
                if ip:
                    zapisz_do_pliku(ip)
                input(f'\n{C.GRAY}  [Enter aby wrocic]{C.RESET}')

            elif wybor == '5':
                lista = input(f'{C.CYAN}  Podaj IP po przecinku: {C.RESET}').strip()
                if lista:
                    for adres in lista.split(','):
                        adres = adres.strip()
                        if adres:
                            pokaz_status(adres)
                input(f'\n{C.GRAY}  [Enter aby wrocic]{C.RESET}')

            elif wybor == '0':
                print(f'{C.BR_MAGENTA}  Zamykam...{C.RESET}')
                sys.exit(0)

            else:
                print(f'{C.RED}  Nieznana opcja: "{wybor}"{C.RESET}')
                time.sleep(1)

        except KeyboardInterrupt:
            print(f'\n{C.BR_MAGENTA}  Zamykam...{C.RESET}')
            sys.exit(0)
        except Exception as e:
            print(f'{C.RED}  Blad: {e}{C.RESET}')
            input(f'{C.GRAY}  [Enter aby kontynuowac]{C.RESET}')

# ============================================================
# START
# ============================================================
if __name__ == '__main__':
    if len(sys.argv) > 1:
        adres = sys.argv[1]
        if len(sys.argv) > 2:
            adres += ':' + sys.argv[2]
        pokaz_status(adres)
    else:
        menu()