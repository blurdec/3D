"""Palisle's Music Studio props, in the same coordinate and tint space as shop goods."""
from kit import *

DARK = '#685165'


def strings(small):
    k = Kit(513 if small else 512)
    w = .75 if small else 1.
    for x in (-.18, .18):
        k.box(x * w, .01, 0, .09, .34, .12, OAK)
    with k.at(0, .035, .08, size=w, tip=-.12):
        k.ball(0, -.01, .26, (.25, .095, .24), TINT, fine(24, 14), tint=True)
        k.ball(0, -.01, .47, (.195, .09, .185), TINT, fine(24, 14), tint=True)
        k.ball(0, -.104, .445, (.082, .009, .081), DARK)
        k.box(0, -.028, .69, .094, .079, .42, WOOD, .019)
        k.box(0, -.071, .715, .091, .018, .37, DARK, .006)
        k.box(0, -.012, .945, .145, .08, .125, TINT, tint=True)
        k.box(0, -.106, .225, .131, .037, .042, OAK, .009)
        for i in range(4 if small else 6):
            x = -.041 + i * (.026 if small else .016)
            k.rod([(x, -.129, .225), (x * .73, -.094, .91)], .0027, CREAM, 5, 0)
        for i in range(6):
            k.box(0, -.083, .55 + i * .053, .084, .008, .0055, CREAM, .002)
        for x in (-.08, .08):
            for z in (.91, .97):
                k.ball(x, -.009, z, (.024, .018, .016), CREAM, 8)
    return k


def guitar():
    return strings(False)


def ukulele():
    return strings(True)


def drums():
    k = Kit(514)
    for x, y, z, r in ((0, -.1, 0, .25), (-.30, .065, .12, .158), (.30, .10, .17, .175)):
        if z:
            for side in (-1,1):
                k.rod([(x+side*r*.49,y-.06,0),(x+side*r*.35,y-.015,z+.07)],.017,OAK,7,1)
        k.turned(x,y,z,[(r*.88,0),(r,.028),(r,.24),(r*.97,.266)], TINT, fine(24,14), tint=True)
        for h in (.025,.252):
            k.turned(x,y,z+h,[(r+.006,-.012),(r+.012,0),(r+.006,.012),(r*.9,.012)], WOOD, fine(24,14))
        k.turned(x,y,z+.268,[(r*.94,0),(r*.94,.014),(0,.014)], CREAM, fine(24,14))
    for x,y,h in ((-.47,.10,.53),(.37,.30,.68)):
        k.rod([(x,y,0),(x,y,h)],.015,OAK,7,1)
        k.turned(x,y,h,[(.14,-.018),(.15,0),(.045,.028),(0,.028)],BUTTER, fine(24,14))
    return k


def kalimba():
    k = Kit(515)
    k.box(0,0,0,.53,.60,.20,TINT,.085,tint=True)
    k.ball(0,-.13,.205,(.075,.075,.009),DARK,18)
    k.box(0,.15,.226,.47,.060,.027,WOOD,.012)
    for i in range(9):
        x=(i-4)*.049
        length=.30-abs(i-4)*.027
        k.box(x,.16-length*.5,.247,.031,length,.019,'#e5ddec',.007)
        k.ball(x,.16-length,.251,(.015,.016,.009),CREAM,8)
    return k


def xylophone():
    k = Kit(516)
    for y in (-.145,.145):
        k.box(0,y,0,.82,.08,.20,TINT,.032,tint=True)
    for i,color in enumerate((PINK,PEACH,BUTTER,MINT,BLUE,LAV,PINK,PEACH)):
        x = (i-3.5)*.10
        k.box(x,0,.198,.092,.55-.034*i,.078,color,.027)
        k.ball(x,.12,.278,(.012,.012,.008),WOOD,7)
    for x,y in ((-.22,-.23),(.23,-.22)):
        k.rod([(x,y,.04),(x+.19,y-.095,.04)],.015,OAK,7,1)
        k.ball(x,y,.04,.035,LAV,8)
    return k


INSTRUMENTS = {f.__name__: f for f in (guitar, ukulele, drums, kalimba, xylophone)}
FIRST = dict(zip(INSTRUMENTS, ('peach','mint','pink','lilac','blue')))
