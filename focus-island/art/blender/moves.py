"""Every movement of the animals. A movement is a function of time from 0 to 1 that puts a pose together."""
import math
import numpy as np
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector
from rig import BOOK, FACE, FPS, PROPS

TAU = 2 * math.pi
sin, cos = math.sin, math.cos
UP = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # how a bone that points up is turned
SHOULDER, REACH = Vector((.15, -.005, .385)), .19
REST = {'arm': Vector((.095, -.03, -.15)).normalized(), 'hand': Vector((.045, -.018, -.075)).normalized(), 'pencil': Vector((-.017, -.045, -.115)).normalized()}


def ease(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def keys(t, *points):
    """A value that eases from one point in time to the next."""
    if t <= points[0][0]:
        return points[0][1]
    for (a, x), (b, y) in zip(points, points[1:]):
        if t <= b:
            return x + (y - x) * ease((t - a) / (b - a))
    return points[-1][1]


class Pose:
    def __init__(s, face='open', mouth='mouth', hold=()):
        s.q, s.at, s.k = {}, {}, {}
        on = {'open': 'eyes', 'shut': 'shut', 'joy': 'joy'}[face]
        for f in FACE:
            s.k[f] = Vector((1,) * 3) if f in (on, mouth) else Vector((.001,) * 3)
        for h in PROPS:
            s.k[h] = Vector((1,) * 3) if h in hold else Vector((.001,) * 3)

    def turn(s, bone, x=0., y=0., z=0.):
        """Degrees about right, back and up, on top of what is there."""
        s.q[bone] = Euler((math.radians(x), math.radians(y), math.radians(z)), 'XYZ').to_quaternion() @ s.q.get(bone, Quaternion())
        return s

    def move(s, bone, x=0., y=0., z=0.):
        s.at[bone] = s.at.get(bone, Vector()) + Vector((x, y, z))
        return s

    def size(s, bone, x, y=None, z=None):
        s.k[bone] = Vector((x, x if y is None else y, x if z is None else z))
        return s

    def aim(s, bone, way):
        """Point an arm, a hand or the pencil in a direction seen from the chest."""
        side = -1 if bone.endswith('.R') or bone == 'pencil' else 1
        rest = REST[bone.split('.')[0]].copy()
        if bone != 'pencil':
            rest.x *= side
        up = Quaternion()
        if bone.startswith('hand') or bone == 'pencil':
            up = s.q.get('arm' + ('.L' if side > 0 else '.R'), Quaternion())
        if bone == 'pencil':
            up = up @ s.q.get('hand.R', Quaternion())
        s.q[bone] = up.inverted() @ rest.rotation_difference(Vector(way).normalized())
        return s

    def reach(s, side, x, y, z, bend=0., most=1.28):
        """Put a paw at a place in front of the chest. `x` counts outwards on both sides."""
        k = 1 if side == 'L' else -1
        way = Vector((x * k, y, z)) - Vector((SHOULDER.x * k, SHOULDER.y, SHOULDER.z))
        s.aim(f'arm.{side}', way + Vector((k * .35, 0, -.35)) * bend * way.length)
        s.aim(f'hand.{side}', way - Vector((k * .35, 0, -.35)) * bend * way.length)
        return s.size(f'arm.{side}', min(most, max(.92, way.length / REACH)))

    def both(s, bone, x=0., y=0., z=0.):
        """The same on both sides, as in a mirror."""
        return s.turn(bone + '.L', x, y, z).turn(bone + '.R', x, -y, -z)


def breathe(p, t, n, deep=1.):
    b = sin(TAU * n * t)
    p.size('belly', 1 + .012 * deep * b, 1 + .022 * deep * b, 1 + .01 * deep * b).move('head', 0, 0, .0045 * deep * b)
    p.both('arm', 0, -1.6 * deep * b)
    return b


def tail(p, t, n, a, lift=0.):
    for i, b in enumerate(('tail1', 'tail2', 'tail3')):
        p.turn(b, lift * (.5 if i else 1), 0, a * (.8 + .35 * i) * sin(TAU * n * t - i * .7))


def ears(p, t, n, a, fold=0.):
    for side, k in (('L', 1), ('R', -1)):
        w = sin(TAU * n * t + (0 if k > 0 else .9))
        p.turn(f'ear1.{side}', a * w * .6 + fold, k * a * .35 * w).turn(f'ear2.{side}', a * .9 * sin(TAU * n * t - .8) + fold)


def rest_arms(p, droop=0.):
    p.aim('arm.L', (.62, -.2, -.75 - droop)).aim('arm.R', (-.62, -.2, -.75 - droop))


def feet(p):
    """Short legs show in front of a round tummy only when they slide out a little."""
    return p.move('leg.L', .022, -.13, -.055).move('leg.R', -.022, -.13, -.055)


def seated(p, splay=16.):
    p.move('hips', 0, .02, -.012).both('leg', -74, 0, splay)
    return feet(p)


# ---- what they do. Each takes the time and the animal's own style.
def idle(t, s):
    p = Pose()
    rest_arms(p)
    breathe(p, t, 3)
    w = sin(TAU * t) * s['sway']
    p.turn('hips', 0, 1.6 * w).turn('spine', 0, -1.2 * w).turn('head', 1.5 * sin(TAU * t + 1) + keys(t, (.0, 0), (.3, 0), (.38, -3), (.6, -3), (.7, 0)), 2.5 * w, keys(t, (.08, 0), (.17, 9), (.36, 9), (.48, -8), (.68, -8), (.8, 0)))
    tail(p, t, 4, 11 * s['tail'])
    ears(p, t, 3, 2.4 * s['ear'])
    return p


def sit(t, s):
    p = seated(Pose())
    p.reach('L', .13, -.165, .24).reach('R', .13, -.165, .24)
    breathe(p, t, 3)
    w = sin(TAU * t) * s['sway']
    p.turn('spine', 2, 1.5 * w).turn('head', 1.5 * sin(TAU * t + 1), -2.5 * w, 7 * sin(TAU * t + .6)).both('leg', 3 * sin(TAU * 3 * t))
    tail(p, t, 4, 10 * s['tail'])
    ears(p, t, 3, 2.2 * s['ear'])
    return p


def read(t, s):
    """Eyes go along the lines, and once in each round the page turns."""
    p = seated(Pose(hold=('book',)), 20)
    flip = ease((t - .78) / .1)
    lines = t / .74 * 5 if t < .74 else 5
    scan = (lines % 1) if t < .74 else 0
    look = -6 + 12 * ease(scan / .86) * (scan < .86) + (12 * (1 - ease((scan - .86) / .14)) if scan >= .86 else 0)
    p.turn('spine', 5).turn('head', 9 + 3 * min(1, t / .74) * (1 - flip) + 1.2 * sin(TAU * 3 * t), 1.5 * sin(TAU * t), -look * .75 if t < .74 else 4.5 * (1 - flip) + 4.5 * flip)
    turn = 168 * flip * (t < .985)
    p.turn('page', 0, 0, turn)
    # The right paw goes over with the page and comes back.
    over = keys(t, (.72, 0), (.79, 1), (.87, 1), (.94, 0))
    across = ease((t - .78) / .09)
    p.reach('L', .15, -.2, .262).reach('R', .15 - over * .15 * across * 1.2, -.2 + .012 * over, .262 + .055 * over)
    breathe(p, t, 3)
    p.both('leg', 4 * sin(TAU * 2 * t))
    tail(p, t, 3, 7 * s['tail'])
    ears(p, t, 3, 1.8 * s['ear'], 2)
    return p


def at_desk(hold):
    p = Pose(hold=hold)
    p.both('leg', -74, 0, 12).move('hips', 0, .03, -.012)
    return feet(p)


def write(t, s):
    """A few words, a small pause to think, then a few more."""
    p = at_desk(('desk', 'pencil'))
    busy = 1 - keys(t, (.56, 0), (.62, 1), (.8, 1), (.86, 0))
    row = keys(t, (0, 0), (.27, 1), (.31, 0), (.56, 1), (.86, 1), (1, 0))
    n = sin(TAU * 26 * t) * .007 * busy
    p.turn('spine', 9 - 3 * (1 - busy)).turn('head', 13 * busy - 5 * (1 - busy) + 1.2 * sin(TAU * 13 * t) * busy, 5 * (1 - busy) - 3 * busy, 3 - 5 * row * busy + 12 * (1 - busy))
    p.reach('R', .075 - .055 * row, -.215 + n * .6, .3 + abs(n) + .03 * (1 - busy)).reach('L', .16, -.2, .285)
    p.aim('pencil', (.18 + n * 6, -.42, -.9 + .25 * (1 - busy)))
    breathe(p, t, 3)
    tail(p, t, 3, 8 * s['tail'])
    ears(p, t, 3, 2 * s['ear'])
    return p


def study(t, s):
    """Chin on one paw, eyes on the notes, and now and then a nod."""
    p = at_desk(('desk',))
    nod = max(0, sin(TAU * 2 * (t - .62) / .2)) if .62 < t < .82 else 0
    p.turn('spine', 9, 4).turn('head', 10 + 6 * nod + 1.4 * sin(TAU * 2 * t), 7, 5 * sin(TAU * t) - 3)
    p.reach('L', .215, -.165, .5, .25).reach('R', .1, -.21, .285)
    p.turn('hand.R', 0, 0, 6 * sin(TAU * 4 * t))
    breathe(p, t, 3)
    tail(p, t, 2, 10 * s['tail'])
    ears(p, t, 4, 2.4 * s['ear'])
    return p


def walk(t, s):
    p = Pose()
    b, w = s['bounce'], sin(TAU * t)
    for side, k in (('L', 1), ('R', -1)):
        p.turn(f'leg.{side}', 34 * w * k).move(f'leg.{side}', 0, 0, .03 * max(0, cos(TAU * t) * k))
        p.aim(f'arm.{side}', (.55 * k, -.2 + .5 * w * k, -.75))
    p.move('hips', 0, 0, .022 * b * abs(cos(TAU * t))).turn('hips', 4, 4 * s['sway'] * cos(TAU * t), 5 * w).turn('spine', 0, -2.4 * s['sway'] * cos(TAU * t), -6 * w)
    p.turn('head', -2 + 1.6 * cos(TAU * 2 * t), 1.6 * cos(TAU * t), 2 * w)
    p.size('belly', 1, 1 + .02 * cos(TAU * 2 * t), 1)
    tail(p, t, 1, 13 * s['tail'], -6)
    ears(p, t, 2, 5 * s['ear'])
    return p


def sleep(t, s):
    """Flat on the tummy, chin on the rug between both paws."""
    p = Pose('shut')
    b = sin(TAU * 2 * t)
    p.move('hips', 0, .16, .02).turn('hips', 88).turn('spine', 6).move('head', 0, -.122, -.035).turn('head', -92 + 1.2 * b, 7)
    p.size('belly', 1 + .015 * b, 1 + .04 * b, 1).both('leg', 14, 0, 0).both('leg', 0, -14, 0)
    for g, side in ((1, 'L'), (-1, 'R')):  # both paws stretched out past the cheeks
        p.aim(f'arm.{side}', (.95 * g, -.72, 1)).size(f'arm.{side}', 1.3).aim(f'hand.{side}', (-.05 * g, -.1, 1))
    for i, k in enumerate(('tail1', 'tail2', 'tail3')):
        p.turn(k, -72 if i == 0 else -16, 0, (14 + 9 * i) * s['tail'] + 3 * sin(TAU * t - i))
    ears(p, t, 1, 1.5 * s['ear'], -40 if s['name'] == 'rabbit' else 6)
    return p


def stretch(t, s):
    up = keys(t, (.05, 0), (.32, 1), (.66, 1), (.88, 0))
    lean = keys(t, (.34, 0), (.46, 1), (.58, -1), (.68, 0))
    yawn = .3 < t < .66
    p = Pose('shut' if yawn else 'open', 'yum' if yawn else 'mouth')
    rest_arms(p)
    for side, k in (('L', 1), ('R', -1)):
        a = p.q[f'arm.{side}']
        high = Pose().aim(f'arm.{side}', (.86 * k, -.42, .62)).q[f'arm.{side}']
        p.q[f'arm.{side}'] = Quaternion.slerp(a, high, up)
        p.size(f'arm.{side}', 1 + .26 * up)
    p.size('belly', 1 - .05 * up, 1 - .04 * up, 1 + .07 * up).move('head', 0, 0, .02 * up).move('hips', 0, 0, .012 * up)
    p.turn('hips', -4 * up, 6 * lean).turn('spine', -3 * up, 6 * lean).turn('head', -9 * up, 5 * lean)
    tail(p, t, 2, 9 * s['tail'], -14 * up)
    ears(p, t, 2, 3 * s['ear'], 8 * up)
    return p


def drink(t, s):
    sip = keys(t, (.18, 0), (.34, 1), (.6, 1), (.76, 0))
    p = seated(Pose('shut' if .34 < t < .62 else 'open', hold=('mug',)))
    p.move('mug', 0, .015 * sip, .195 * sip - .005).turn('mug', -26 * sip)
    p.reach('L', .098, -.205 + .01 * sip, .262 + .185 * sip, .3).reach('R', .098, -.205 + .01 * sip, .262 + .185 * sip, .3)
    p.turn('head', 5 - 9 * sip, 0, 5 * sin(TAU * t) * (1 - sip)).turn('spine', 2)
    breathe(p, t, 3)
    tail(p, t, 3, 9 * s['tail'])
    ears(p, t, 3, 2.2 * s['ear'])
    return p


def snack(t, s):
    bite = max(0, sin(TAU * 2 * t)) ** .7 if t < .5 else 0
    chew = t >= .25
    p = seated(Pose('joy' if .55 < t < .9 else 'open', hold=('treat',)))
    p.reach('R', .06, -.215, .3 + .16 * bite, .3).reach('L', .14, -.165, .24)
    p.turn('head', 3 + (1.6 * sin(TAU * 9 * t) if chew else 0), 4 * sin(TAU * t)).turn('spine', 2)
    breathe(p, t, 3)
    tail(p, t, 4, 11 * s['tail'])
    ears(p, t, 4, 2.6 * s['ear'])
    return p


def wave(t, s):
    up = keys(t, (.02, 0), (.18, 1), (.8, 1), (.98, 0))
    p = Pose('joy' if .12 < t < .86 else 'open', 'yum' if .12 < t < .86 else 'mouth')
    rest_arms(p)
    swing = sin(TAU * 3 * t) * up
    high = Pose().aim('arm.R', (-.92, -.5, .5 + .25 * swing)).q['arm.R']
    p.q['arm.R'] = Quaternion.slerp(p.q['arm.R'], high, up)
    p.turn('hand.R', 0, 22 * sin(TAU * 3 * t - .5) * up).size('arm.R', 1 + .25 * up)
    p.turn('hips', 0, 3 * up).turn('spine', 0, 3 * up + 1.5 * swing).turn('head', -2 * up, 7 * up - 1.5 * swing).move('hips', 0, 0, .012 * up * abs(sin(TAU * 3 * t)) * s['bounce'])
    breathe(p, t, 1)
    tail(p, t, 4, 15 * s['tail'])
    ears(p, t, 3, 4 * s['ear'])
    return p


def jump(p, t, n, high, s):
    """`n` hops: crouch, fly, land softly."""
    u = (t * n) % 1
    fly = max(0, sin(math.pi * (u - .22) / .56)) if .22 < u < .78 else 0
    low = max(0, 1 - abs(u - .1) / .12) + max(0, 1 - abs(u - .86) / .1)
    # The whole body flies, so up stays up when it is upside down.
    p.move('root', 0, 0, high * fly).move('hips', 0, 0, -.03 * low)
    p.size('belly', 1 + .06 * low - .03 * fly, 1 + .06 * low - .03 * fly, 1 - .07 * low + .04 * fly).move('head', 0, 0, -.018 * low + .008 * fly)
    p.both('leg', -10 * low + 24 * fly, -10 * fly)
    return fly, low


# How far a sitting panda has to rise or sink every 20 degrees, so that it rolls on the floor and not through it.
ROLL = (-.001, .026, -.005, -.087, -.170, -.120, -.016, .038, .034, -.027, .034, .038, -.016, -.120, -.170, -.087, -.005, .026, -.001)


def cheer(t, s):
    """Each has its own way to be glad."""
    p, kind = Pose('joy', 'yum'), s['name']
    b = s['bounce']
    fly, low = 0, 0
    if kind == 'dog':
        fly, low = jump(p, t, 3, .13 * b, s)
        p.turn('root', 0, 0, 360 * ease((t - .3) / .42))
        p.reach('L', .37, -.12, .44 + .06 * fly).reach('R', .37, -.12, .44 + .06 * fly)
        tail(p, t, 12, 22)
    elif kind == 'fox':
        fly, low = jump(p, t, 2, (.12 if t < .5 else .26) * b, s)
        if t > .5:
            u = ease(((t - .5) * 2 - .24) / .52)
            a = TAU * u
            # A backwards somersault about the middle of the body, not the feet.
            p.turn('root', -360 * u).move('root', 0, -.5 * sin(a), .5 * (1 - cos(a)))
        p.reach('L', .37, -.12, .46).reach('R', .37, -.12, .46)
        tail(p, t, 4, 20)
    elif kind == 'panda':
        roll = 360 * ease((t - .16) / .5)
        seated(p, 22)
        a = math.radians(roll)
        # Over the side and up again, like a ball.
        p.turn('root', 0, roll).move('root', -.5 * sin(a), 0, .5 * (1 - cos(a)) + float(np.interp(roll, range(0, 361, 20), ROLL)))
        up = keys(t, (.66, 0), (.76, 1), (.92, 1), (1, 0))
        p.reach('L', .2 + .17 * up, -.12, .26 + .2 * up).reach('R', .2 + .17 * up, -.12, .26 + .2 * up)
        tail(p, t, 3, 8)
    elif kind == 'rabbit':
        fly, low = jump(p, t, 4, .2, s)
        p.reach('L', .17, -.19, .4, .3).reach('R', .17, -.19, .4, .3)
        tail(p, t, 8, 10)
    elif kind == 'bear':
        fly, low = jump(p, t, 2, .09, s)
        sway = sin(TAU * 2 * t)
        p.turn('hips', 0, 7 * sway).turn('head', 0, -6 * sway)
        p.reach('L', .37, -.12, .46 + .05 * sway).reach('R', .37, -.12, .46 - .05 * sway)
        tail(p, t, 4, 8)
    else:
        fly, low = jump(p, t, 3, .13, s)
        one = keys(t, (.0, 1), (.3, 1), (.36, 0), (.62, 0), (.7, 1))
        p.reach('L', .36, -.13, .34 + .15 * one).reach('R', .36, -.13, .49 - .15 * one)
        p.turn('hand.L', 24 * sin(TAU * 6 * t)).turn('hand.R', 24 * sin(TAU * 6 * t + 1)).turn('spine', 0, 6 * (one - .5))
        tail(p, t, 3, 18, -18)
    if kind != 'panda':
        p.turn('head', -6 + 5 * low, 4 * sin(TAU * t))
    ears(p, t, 6, 3, 26 * low * s['ear'] - 14 * fly * s['ear'])
    return p


def special(t, s):
    """The small habit that tells one animal from another."""
    kind = s['name']
    if kind == 'cat':  # washes its face
        on = keys(t, (.06, 0), (.16, 1), (.84, 1), (.94, 0))
        p = seated(Pose('shut' if .14 < t < .86 else 'open'))
        a = TAU * 5 * t
        p.reach('L', .13, -.165, .24).reach('R', .13 + on * (.05 + .03 * sin(a)), -.165 - .12 * on, .24 + on * (.3 + .05 * cos(a)), .3 * on, 1.75)
        p.turn('head', 6 * on + 3 * on * cos(a), -8 * on, 6 * on * sin(a))
        tail(p, t, 2, 16)
        ears(p, t, 5, 3)
    elif kind == 'dog':  # tilts its head at you, tongue out
        side = keys(t, (.05, 0), (.13, 1), (.42, 1), (.5, -1), (.84, -1), (.94, 0))
        p = seated(Pose('open', 'yum'))
        p.reach('L', .12, -.17, .22).reach('R', .12, -.17, .22)
        p.turn('head', -3 + 1.6 * sin(TAU * 12 * t), 15 * side).turn('spine', 2, 3 * side)
        breathe(p, t, 8, 1.2)
        tail(p, t, 14, 26)
        ears(p, t, 4, 4)
    elif kind == 'rabbit':  # hides behind its paws, then peeks
        hide = keys(t, (.06, 0), (.16, 1), (.48, 1), (.58, .35), (.8, .35), (.92, 0))
        p = seated(Pose('shut' if .13 < t < .5 else 'open'))
        p.reach('L', .13 + .01 * hide, -.165 - .2 * hide, .24 + .37 * hide, .25 * hide, 2.1).reach('R', .13 + .01 * hide, -.165 - .2 * hide, .24 + .37 * hide, .25 * hide, 2.1)
        p.turn('head', 13 * hide, 0, 8 * keys(t, (.58, 0), (.66, 1), (.76, 1), (.86, 0))).turn('spine', 6 * hide)
        breathe(p, t, 4)
        tail(p, t, 6, 6)
        ears(p, t, 3, 3, 24 * hide)
    elif kind == 'bear':  # pats its tummy
        p = seated(Pose('joy'))
        a = TAU * 4 * t
        p.reach('L', .075, -.235 - .015 * max(0, sin(a)), .27 + .035 * max(0, -sin(a)), .4).reach('R', .075, -.235 - .015 * max(0, -sin(a)), .27 + .035 * max(0, sin(a)), .4)
        p.turn('spine', -2, 4 * sin(TAU * 2 * t)).turn('head', -3, -5 * sin(TAU * 2 * t)).size('belly', 1.02, 1.04 + .012 * abs(sin(a)), 1)
        p.both('leg', 6 * sin(TAU * 2 * t))
        tail(p, t, 2, 5)
        ears(p, t, 4, 2)
    elif kind == 'fox':  # looks around slyly, then points at a thought
        side = keys(t, (.04, 0), (.13, 1), (.32, 1), (.42, -1), (.62, -1), (.72, 0))
        idea = keys(t, (.7, 0), (.78, 1), (.92, 1), (1, 0))
        p = Pose('joy' if idea > .5 else 'open', 'yum' if idea > .5 else 'mouth')
        rest_arms(p)
        a = p.q['arm.R']
        p.q['arm.R'] = Quaternion.slerp(a, Pose().aim('arm.R', (-.9, -.5, .6)).q['arm.R'], idea)
        crouch = abs(side)
        p.turn('hips', 7 * crouch).move('hips', 0, 0, -.012 * crouch + .02 * idea).turn('head', -5 * crouch, 5 * side, 24 * side)
        breathe(p, t, 3)
        tail(p, t, 3, 22, -10 * idea)
        ears(p, t, 5, 5)
    else:  # tips over onto its back and kicks
        back = keys(t, (.08, 0), (.24, 1), (.74, 1), (.92, 0))
        p = seated(Pose('joy' if .2 < t < .8 else 'open', 'yum' if .2 < t < .8 else 'mouth'), 20)
        p.turn('hips', -74 * back).move('hips', 0, .05 * back, .06 * back).turn('head', 26 * back, 5 * sin(TAU * 3 * t) * back)
        p.reach('L', .2, -.18, .36, .1).reach('R', .2, -.18, .36, .1)
        for side, k in (('L', 1), ('R', -1)):
            p.turn(f'leg.{side}', 20 * back * sin(TAU * 4 * t) * k).turn(f'arm.{side}', 14 * back * sin(TAU * 4 * t + 1) * k)
        tail(p, t, 2, 4)
        ears(p, t, 3, 2)
    return p


def blink(t, s):
    p = Pose('open')
    shut = keys(t, (.3, 0), (.42, 1), (.52, 1), (.75, 0))
    p.size('eyes', 1, 1, max(.06, 1 - .94 * shut))
    return p


def twitch(t, s):
    p = Pose()
    a = keys(t, (0, 0), (.14, 1), (.3, -.4), (.44, .9), (.62, -.15), (.8, 0)) * 15 * s['ear']
    return p.turn('ear1.L', a, a * .5).turn('ear2.L', a * .8)


def wag(t, s):
    p = Pose()
    tail(p, t, max(1, round(2 * s['wag'])), 24)
    return p


# name, how it is called in the file, seconds, whether it goes around
CLIPS = [('Idle', idle, 6, True), ('Sitting', sit, 6, True), ('Reading', read, 9, True), ('Writing', write, 8, True), ('Studying', study, 7, True), ('Walking', walk, .95, True),
         ('Sleeping', sleep, 5, True), ('Stretching', stretch, 4, False), ('Drinking', drink, 5, True), ('Snacking', snack, 5, True), ('Waving', wave, 2.4, False), ('Celebrating', cheer, 2.6, False), ('Special', special, 5, False),
         ('Blink', blink, .3, False), ('EarTwitch', twitch, .7, False), ('TailWag', wag, 1, True)]


def apply(rig, pose):
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
        q = pose.q.get(b.name, Quaternion()).to_matrix()
        b.rotation_quaternion = (UP.transposed() @ q @ UP).to_quaternion()
        b.location = UP.transposed() @ pose.at.get(b.name, Vector())
        k = pose.k.get(b.name)
        b.scale = (k.x, k.z, k.y) if k else (1, 1, 1)


def bake(rig, style):
    """Every movement as an action of its own, one key for each frame."""
    rig.animation_data_create()
    names = [b.name for b in rig.pose.bones]
    for title, fn, seconds, loop in CLIPS:
        long = seconds / (style['tempo'] if title in ('Walking', 'Idle', 'Sitting', 'Sleeping', 'TailWag') else 1)
        n = max(2, round(long * FPS))
        act = bpy.data.actions.new(title)
        act.use_fake_user = True
        rig.animation_data.action = act
        rows = {b: [] for b in names}
        for i in range(n + 1):
            t = i / n
            apply(rig, fn(t % 1 if loop else t, style))
            for b in names:
                pb, old = rig.pose.bones[b], rows[b][-1] if rows[b] else None
                q = pb.rotation_quaternion.copy()
                if old and q.dot(old[0]) < 0:
                    q.negate()
                rows[b].append((q, pb.location.copy(), pb.scale.copy()))
        only = {'Blink': ('eyes',), 'EarTwitch': ('ear1.L', 'ear2.L'), 'TailWag': ('tail1', 'tail2', 'tail3')}.get(title)
        for b in only or names:
            for part, prop, size in ((0, 'rotation_quaternion', 4), (1, 'location', 3), (2, 'scale', 3)):
                for k in range(size):
                    c = act.fcurve_ensure_for_datablock(rig, f'pose.bones["{b}"].{prop}', index=k, group_name=b)
                    c.keyframe_points.add(n + 1)
                    c.keyframe_points.foreach_set('co', [x for i in range(n + 1) for x in (i, rows[b][i][part][k])])
                    c.keyframe_points.foreach_set('interpolation', [1] * (n + 1))
                    c.update()
    rig.animation_data.action = None
