'use strict';

// A made-up trip in the layout of the crew site and of a bid package. No real rotation, name or number in here.

const BAR = 'OSS  *RPI/NYC/9001|01DEC';
const FLOWN = `   NYC   PILOT 73N         *** ROTATION OPER
9001     POS-A        EFFECTIVE DEC01          CHECK IN AT 10.16
                                        ACTUAL REPORT TIME 1016
DAY  FLT  T DEPARTS  ARRIVES C BLK  M/U  TURN M EQP
  1  1901  JFK 1130 MIA.1432 * 3.02 0.14  1.11M3777
    D1902 *MIA 1543 ATL.1737   1.54 0.08  2.33 6717
     1903  ATL 2010 SAV.2107   0.57 0.08       3963  2
                                          1.54DHD
SAV  15.58/HOTEL NAME
    1 ROOM  ORIGINALLY BOOKED FOR PLT 1903/01DEC
                                3.59BL             5.00DC
                PWA  FDP/SKD MAX/ACT MAX      10.51/12.30/15.00
   A- LAST ACCLIMATED CITY-JFK  REST CLASS-   13.44/13.44/ 9.00
    PAY REPORT TIME 1335/02     ACTUAL REPORT TIME 1335/02
  2  1904  SAV 1420 ATL.1525   1.05 0.07  2.45 3963
     1905  ATL 1810 JFK.2024 * 2.14 0.09      M3777
                                3.19BL             5.00DC
                PWA  FDP/SKD MAX/ACT MAX       6.49/12.30/15.00
   A- LAST ACCLIMATED CITY-JFK  REST CLASS-   13.44/13.44/ 9.00
          0.00MCD  0.00TRP  0.00DPA  0.24ADG
REGULAR- 10.30TL   7.18TBL  0.46TBMU  1.54TDHD  0.08TDMU
          0.00TDC  0.00DPM  0.00DPA  0.00TRP  0.24ADG
RESERVE- 10.30TL   7.18TBL  0.46TBMU  1.54TDHD  0.08TDMU
          0.00TDC  0.00DPM  0.00DPA  0.00TRP  0.24ADG
TAFB  34.51CR / TAFB  34.38EX
  0.00HOL  0.00CARVE  0.20SIT  1.33EDP
ROT HAS BEEN REVISED - CREW TRACKER/O 555123
A  0999991 SAMPLE, PAT B              RES
B  0999992 EXAMPLE, KIM               REG`;

// The same trip as a bid package prints it: the flown legs are the planned ones, so nothing differs.
const PLANNED = `#9001  TU  EFFECTIVE  DEC01  ONLY  CHECK-IN  AT  10.16
DAY  FLIGHT  T  DEPARTS  ARRIVES  C  BLK.  TURN  BLK/MAX  FDP/MAX  PWA  FDP/MAX
A  1901  JFK  1130  MIA  1432*  3.02  1.11  739  M  2
DH  1902  MIA  1543  ATL  1737  1.54  2.33  321
1903  ATL  2010  SAV  2107  .57  739  10.51/13.00  10.51/12.30  2
1.54DHD
SAV  15.58/HOTEL  NAME  3.59/  9.00  .00CRD  5.53TL
B  1904  SAV  1420  ATL  1525  1.05  2.45  739  2
1905  ATL  1810  JFK  2024  2.14  739  M  6.49/13.00  6.49/12.30  2
3.19/  9.00  .00CRD  3.19TL
.00MCD  .00TRP  .00DPA  .24ADG
TOTAL  CREDIT  10.30TL  7.18BL  3.12CR  17.40FDP  TAFB  34.38
TOTAL  PAY  12:23TL  .20SIT  1.33EDP  .00HOL  .00CARVE`;

// The flown trip without M/U: then its scheduled blocks are unknown and nothing contradicts PLANNED.
const FLOWN_EVEN = FLOWN.replace(/(\d\.\d\d) 0\.\d\d  (?=[ \d])/g, '$1       ').replace(/0\.46TBMU/g, '0.00TBMU').replace(/0\.08TDMU/g, '0.00TDMU').replace(/ROT HAS.*\n/, '');

module.exports = { BAR, FLOWN, FLOWN_EVEN, PLANNED };
