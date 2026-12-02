"""Character/animation definitions. Frame numbers are box indices in work/seg/<sheet>.json.
src_left: animations whose SOURCE art faces LEFT (flipped at build time so every atlas frame faces RIGHT).
Facing was verified per row by eye (see work/review/*) - the MANIFEST was wrong for several sheets."""
R=lambda a,b: list(range(a,b+1))
def enemy(sheet,H,rows,src_left,fps=None,**kw):
    idle,walk,atk,hurt,death=rows
    d=dict(sheet=sheet,H=H,ref=idle,src_left=src_left,anims={
        'idle':(idle,6,True),'walk':(walk,11,True),'attack':(atk,13,False),
        'hurt':(hurt[:2],10,False),'stun':(hurt[-2:],4,True),'death':(death,10,False)})
    d.update(kw); return d
ALL=['idle','walk','attack','hurt','stun','death']
CHARS={
 'hero':dict(sheet='hero_moves',H=362,ref=R(0,3),src_left=set(),anims={
    'idle':(R(0,3),6,True),'run':(R(4,11),14,True),
    'jump':([13],1,False),'tuck':([14],1,False),'fall':([15],1,False),'land':([12],12,False),
    'atk1':([16,17],18,False),'atk2':([18,19],18,False),'atk3':([20,21],16,False),
    'heavy':(R(22,25),14,False),'air':([17],1,False),
    'grab':([26,27],8,True),'lift':([28,29],8,False),'throw':([30],1,False),
    'shoot':(R(31,33),16,False),'roll':(R(34,38),16,False),
    'hurt':([39,40],10,False),'death':(R(41,44),8,False)},
    fix={30:'leftpart'}),
 'chain':enemy('enemy_chain_goon',356,[R(0,3),R(4,11),R(12,19),R(20,23),R(24,29)],set(ALL)),
 'lathi':enemy('enemy_lathi_thug',362,[R(0,3),R(4,11),R(12,19),R(20,23),R(24,28)],set(ALL)),
 'knife':enemy('enemy_knife_gangster',362,[R(0,3),R(4,11),R(12,17),R(18,21),R(22,25)],set(ALL)),
 'dacoit':enemy('enemy_dacoit_rifleman_v1',362,[R(2,4),R(6,13),R(15,20),R(22,25),R(27,32)],set()),
 'bouncer':enemy('enemy_bald_bouncer',431,[R(0,3),R(4,11),R(12,19),R(20,23),R(24,30)],set(ALL)),
 'gunman':enemy('enemy_suit_gunman',369,[R(0,3),R(4,11),R(12,19),R(20,23),R(24,30)],set(ALL)-{'attack'}),
 'pappu':dict(sheet='boss_pappu_shetty',H=438,ref=R(0,4),src_left=set(),anims={
    'idle':(R(0,4),6,True),'walk':(R(5,11),9,True),'atkA':(R(13,18),12,False),'atkB':(R(19,25),11,False),
    'atkC':(R(26,30),9,False),'hurt':([31,32],10,False),'death':(R(33,42),9,False)}),
 'kesar':dict(sheet='boss_kesar_singh',H=412,ref=R(0,3),src_left=set(),anims={
    'idle':(R(0,3),6,True),'walk':(R(4,11),10,True),'atkA':(R(12,18),12,False),'atkB':(R(19,25),13,False),
    'atkC':(R(26,31),11,False),'hurt':([34,35],10,False),'death':(R(36,47),10,False)},vfx={'boom':[32,33]},fix={22:'main'}),
 'rani':dict(sheet='boss_rani_chandrika',H=394,ref=R(0,3),src_left=set(),anims={
    'idle':(R(0,3),6,True),'walk':(R(4,12),11,True),'atkA':(R(13,19),14,False),'atkB':(R(20,27),14,False),
    'atkC':(R(28,34),12,False),'hurt':([35,36],10,False),'death':(R(37,47),10,False)}),
 'lohar':dict(sheet='boss_lohar',H=481,ref=R(0,3),src_left=set(),anims={
    'idle':(R(0,3),6,True),'walk':(R(4,11),9,True),'atkA':(R(12,18),12,False),'atkB':(R(19,25),12,False),
    'atkC':(R(26,33),11,False),'taunt':(['34a']+R(35,39),8,False),'hurt':(['34b',40],10,False),'death':(R(42,51),9,False)},
    split={34:2}),
 'aghori':dict(sheet='boss_aghori_baba',H=419,ref=R(0,3),src_left=set(),anims={
    'idle':(R(0,3),6,True),'walk':(R(4,10),9,True),'atkA':(R(11,16),11,False),'atkB':(R(17,24),10,False),
    'atkC':(R(25,32),10,False),'hurt':([33,34],10,False),'death':(R(35,45),9,False)}),
 'vikram':dict(sheet='boss_vikram_malhotra',H=400,ref=R(0,3),src_left=set(),anims={
    'idle':(R(0,3),6,True),'walk':(R(4,11),10,True),'atkA':(R(12,19),13,False),'atkB':(R(20,27),14,False),
    'atkC':([28,29,30,31,32,35],11,False),'hurt':([37,38],10,False),'death':(R(39,50),9,False)},vfx={'boom2':[33,34]},fix={30:'main',31:'main'}),
}
# Grab/throw sheet frames (tools/grab_build.py writes p0-p5, pt, k0-k3 into work/frames/<char>/ AFTER build_sprites.py).
# p*: Rudra + this character as one combined sprite (Rudra on the left, facing RIGHT); pt: Rudra throw follow-through;
# k*: this character airborne / tumbling / landing / lying (flipped at build so they face RIGHT like every atlas frame).
GRAB_ANIMS={'pgrab':(['p0','p1','p2'],12,False),'phold':(['p1','p2'],4,True),'plift':(['p3','p4','p5'],10,False),
            'pthrow':(['pt'],1,False),'kfly':(['k0','k1'],7,True),'kland':(['k2'],1,False),'klie':(['k3'],1,False)}
GRAB_CHARS=['chain','lathi','knife','dacoit','bouncer','gunman','pappu','kesar','rani','lohar','aghori','vikram']
GANG_DEATH=(['k1','k2','k3'],8,False)    # gang enemies: the new tumble/land/lying frames are also their death
