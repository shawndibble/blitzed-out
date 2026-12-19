import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import actionStringReplacement from '../actionStringReplacement';
import { sequenceSource, setRandomSource } from '../random';
import type { LocalPlayer } from '@/types/localPlayers';

// Use the global i18next mock from setupTests.ts which has anatomy data

describe('actionStringReplacement', () => {
  describe('generic placeholders mode', () => {
    it('replaces role placeholders with generic terms', () => {
      const result = actionStringReplacement(
        '{player} kisses {dom}.',
        'sub',
        'TestPlayer',
        undefined,
        true
      );

      expect(result).toBe('The current player kisses a dominant.');
    });

    it('replaces anatomy placeholders with neutral terms', () => {
      const result = actionStringReplacement(
        'Touch your {genital}.',
        'sub',
        'TestPlayer',
        undefined,
        true
      );

      expect(result).toBe('Touch your genitals.');
    });

    it('replaces all anatomy placeholders generically', () => {
      const result = actionStringReplacement(
        '{pronoun_subject} touches {pronoun_possessive} {genital} and {chest}.',
        'sub',
        'TestPlayer',
        undefined,
        true
      );

      expect(result).toBe('They touches their genitals and chest.');
    });

    it('uses selected gender for anatomy placeholders when provided', () => {
      const result = actionStringReplacement(
        '{player} touches {pronoun_possessive} {genital}.',
        'dom',
        'TestPlayer',
        undefined,
        true,
        'male',
        'en'
      );

      expect(result).toBe('The current player touches his dick.');
    });

    it('resolves piped tokens instead of printing them raw on the tile', () => {
      // The board preview has no players to aim a |dom at; an unmatched token
      // used to reach the tile verbatim.
      const result = actionStringReplacement(
        "{dom} presses {pronoun_possessive|dom} {genital|dom} against {sub}'s face.",
        'sub',
        'TestPlayer',
        undefined,
        true
      );

      expect(result).toBe("A dominant presses their genitals against a submissive's face.");
    });

    it('resolves piped tokens raw-free when a gender is selected too', () => {
      const result = actionStringReplacement(
        'Touch {genital|dom} and {chest|other}.',
        'dom',
        'TestPlayer',
        undefined,
        true,
        'male',
        'en'
      );

      // |dom is the reader here; |other names nobody this path can identify.
      expect(result).toBe('Touch dick and chest.');
    });
  });

  describe('fixed-gender anatomy pipes', () => {
    const action =
      "{dom} puts {pronoun_possessive|male} {genital|male} in {sub}'s {genital|female}.";
    const expected = "Alex puts his dick in Sam's pussy.";
    const players: LocalPlayer[] = [
      {
        id: '1',
        name: 'Alex',
        role: 'dom',
        gender: 'female',
        order: 0,
        isActive: true,
        deviceId: 'd',
        location: 0,
        isFinished: false,
      },
      {
        id: '2',
        name: 'Sam',
        role: 'sub',
        gender: 'male',
        order: 1,
        isActive: false,
        deviceId: 'd',
        location: 0,
        isFinished: false,
      },
    ];

    it('names the gendered term regardless of who fills the slot (local)', () => {
      expect(actionStringReplacement(action, 'dom', 'Alex', players, false, 'female', 'en')).toBe(
        expected
      );
    });

    it('resolves without a roster (solo/online)', () => {
      expect(actionStringReplacement(action, 'dom', 'Alex', undefined, false, 'female', 'en')).toBe(
        "Alex puts his dick in another player's pussy."
      );
    });

    it('resolves in the board preview with and without a selected gender', () => {
      const withGender = actionStringReplacement(
        'a {genital|male}, a {genital|female}',
        'dom',
        'X',
        undefined,
        true,
        'female',
        'en'
      );
      const without = actionStringReplacement(
        'a {genital|male}, a {genital|female}',
        'dom',
        'X',
        undefined,
        true
      );
      expect(withGender).toBe('A dick, a pussy');
      expect(without).toBe('A dick, a pussy');
    });

    it('never straps on for a female pipe in a penetrative action', () => {
      expect(
        actionStringReplacement(
          '{genital|female}',
          'dom',
          'Alex',
          undefined,
          false,
          'female',
          'en',
          true
        )
      ).toBe('Pussy');
    });
  });

  describe('local multiplayer mode', () => {
    let localPlayers: LocalPlayer[];

    beforeEach(() => {
      localPlayers = [
        {
          id: '1',
          name: 'Mike',
          gender: 'male',
          role: 'dom',
          order: 0,
          isActive: true,
          deviceId: 'device1',
          location: 0,
          isFinished: false,
        },
        {
          id: '2',
          name: 'Jessica',
          gender: 'female',
          role: 'sub',
          order: 1,
          isActive: false,
          deviceId: 'device1',
          location: 0,
          isFinished: false,
        },
      ];
    });

    it('replaces role placeholders with player names', () => {
      const result = actionStringReplacement(
        '{dom} kisses {sub}.',
        'dom',
        'Mike',
        localPlayers,
        false
      );

      expect(result).toBe('Mike kisses Jessica.');
    });

    it('replaces anatomy placeholders for male player', () => {
      const result = actionStringReplacement(
        'Touch your {genital}.',
        'dom',
        'Mike',
        localPlayers,
        false
      );

      expect(result).toBe('Touch your dick.');
    });

    it('replaces anatomy placeholders for female player', () => {
      const result = actionStringReplacement(
        'Touch your {genital}.',
        'sub',
        'Jessica',
        localPlayers,
        false
      );

      expect(result).toBe('Touch your pussy.');
    });

    it('uses strapon for female dom on a penetrative tile', () => {
      const femaleDom: LocalPlayer = {
        ...localPlayers[1],
        role: 'dom',
        name: 'Sarah',
      };
      const players = [femaleDom, localPlayers[0]];

      const result = actionStringReplacement(
        'Use your {genital} on {sub}.',
        'dom',
        'Sarah',
        players,
        false,
        undefined,
        'en',
        true
      );

      expect(result).toContain('strapon');
    });

    describe('the {tip} placeholder', () => {
      it('resolves to the clit for a female player', () => {
        const result = actionStringReplacement(
          "{sub} sucks {dom}'s {tip}.",
          'sub',
          'Mike',
          [
            { ...localPlayers[1], role: 'dom' },
            { ...localPlayers[0], role: 'sub' },
          ],
          false
        );

        expect(result).toBe("Mike sucks Jessica's clit.");
      });

      it('resolves to the tip for a male player', () => {
        const result = actionStringReplacement(
          "{sub} sucks {dom}'s {tip}.",
          'sub',
          'Jessica',
          localPlayers,
          false
        );

        expect(result).toBe("Jessica sucks Mike's tip.");
      });

      it('follows the genital onto the strapon for a penetrative female dom', () => {
        const femaleDom: LocalPlayer = { ...localPlayers[1], role: 'dom', name: 'Sarah' };
        const result = actionStringReplacement(
          "{sub} licks {dom}'s {tip}.",
          'sub',
          'Mike',
          [femaleDom, { ...localPlayers[0], role: 'sub' }],
          false,
          undefined,
          'en',
          true
        );

        expect(result).toBe("Mike licks Sarah's tip.");
      });
    });

    it('resolves a |dom token against the dom, not against whoever is reading', () => {
      // A bare {genital} borrows the reader's anatomy. English hides that
      // behind the "{dom}'s {genital}" possessive form, but no other language
      // has that word order — hence the pipe.
      const result = actionStringReplacement(
        "{sub} wets all of {dom}'s {genital|dom}.",
        'sub',
        'Jessica',
        localPlayers,
        false
      );

      expect(result).toBe("Jessica wets all of Mike's dick.");
    });

    it('straps on a vers player cast as the dom of a penetrative tile', () => {
      // The slot the action assigns, not the player's configured role, decides:
      // a vers player standing in as {dom} used to keep real anatomy.
      const versFemale: LocalPlayer = { ...localPlayers[1], role: 'vers', name: 'Sarah' };
      const maleSub: LocalPlayer = { ...localPlayers[0], role: 'sub' };

      const result = actionStringReplacement(
        "{sub} takes {dom}'s {genital} in their mouth.",
        'sub',
        'Mike',
        [versFemale, maleSub],
        false,
        undefined,
        'en',
        true
      );

      expect(result).toBe("Mike takes Sarah's strapon in their mouth.");
    });

    it('keeps real anatomy for female dom on a non-penetrative tile (bating regression)', () => {
      const femaleDom: LocalPlayer = {
        ...localPlayers[1],
        role: 'dom',
        name: 'Sarah',
      };
      const players = [femaleDom, localPlayers[0]];

      // A non-penetrative (false) tile keeps real anatomy for a female dom.
      const result = actionStringReplacement(
        'Rub your {genital} 30 times, one deep breath each.',
        'dom',
        'Sarah',
        players,
        false,
        undefined,
        'en',
        false
      );

      expect(result).toContain('pussy');
      expect(result).not.toContain('strapon');
    });

    it('replaces {hole} placeholder appropriately', () => {
      const result = actionStringReplacement(
        "Finger {sub}'s {hole}.",
        'dom',
        'Mike',
        localPlayers,
        false
      );

      expect(result).toBe("Finger Jessica's pussy.");
    });

    it('replaces {chest} placeholder for female', () => {
      const result = actionStringReplacement(
        "Touch {sub}'s {chest}.",
        'dom',
        'Mike',
        localPlayers,
        false
      );

      expect(result).toBe("Touch Jessica's breasts.");
    });

    it('handles non-binary player', () => {
      const nonBinaryPlayer: LocalPlayer = {
        id: '3',
        name: 'Alex',
        gender: 'non-binary',
        role: 'vers',
        order: 2,
        isActive: false,
        deviceId: 'device1',
        location: 0,
        isFinished: false,
      };
      const players = [nonBinaryPlayer, ...localPlayers];

      const result = actionStringReplacement(
        '{player} touches {pronoun_possessive} {genital}.',
        'vers',
        'Alex',
        players,
        false
      );

      expect(result).toBe('Alex touches their genitals.');
    });

    it('handles player without gender (defaults to neutral)', () => {
      const playerNoGender: LocalPlayer = {
        id: '4',
        name: 'Sam',
        // gender field omitted
        role: 'sub',
        order: 3,
        isActive: false,
        deviceId: 'device1',
        location: 0,
        isFinished: false,
      };
      const players = [playerNoGender];

      const result = actionStringReplacement('Touch your {genital}.', 'sub', 'Sam', players, false);

      expect(result).toBe('Touch your genitals.');
    });

    it('handles vers player choosing dom role', () => {
      const versPlayer: LocalPlayer = {
        id: '5',
        name: 'Pat',
        gender: 'male',
        role: 'vers',
        order: 4,
        isActive: false,
        deviceId: 'device1',
        location: 0,
        isFinished: false,
      };
      const players = [versPlayer, localPlayers[1]];

      // This should randomly choose dom or sub, but name should always appear
      const result = actionStringReplacement('{dom} touches {sub}.', 'vers', 'Pat', players, false);

      expect(result).toContain('Pat');
    });

    describe('the vers coin-flip, now that it has a seam', () => {
      const versPlayer: LocalPlayer = {
        id: '5',
        name: 'Pat',
        gender: 'male',
        role: 'vers',
        order: 4,
        isActive: false,
        deviceId: 'device1',
        location: 0,
        isFinished: false,
      };
      let restore: (() => void) | undefined;

      afterEach(() => {
        restore?.();
        restore = undefined;
      });

      it('gives the vers player dom when the coin lands under half', () => {
        restore = setRandomSource(sequenceSource([0.49]));

        const result = actionStringReplacement('{dom} touches {sub}.', 'vers', 'Pat', [
          versPlayer,
          ...localPlayers,
        ]);

        // CONTEXT.md calls this by design; until the seam existed nothing could
        // verify the design, only that a name appeared somewhere.
        expect(result).toBe('Pat touches Jessica.');
      });

      it('gives the vers player sub when the coin lands at or above half', () => {
        restore = setRandomSource(sequenceSource([0.5]));

        const result = actionStringReplacement('{dom} touches {sub}.', 'vers', 'Pat', [
          versPlayer,
          ...localPlayers,
        ]);

        expect(result).toBe('Mike touches Pat.');
      });

      it('does not consume a draw when there is no coin-flip to make', () => {
        restore = setRandomSource(sequenceSource([0.49, 0.5]));

        // A {player}-only action needs no flip. If it drew anyway, the next
        // action's flip would land on the wrong value.
        actionStringReplacement('{player} stretches.', 'vers', 'Pat', undefined);
        const result = actionStringReplacement('{dom} touches {sub}.', 'vers', 'Pat', [
          versPlayer,
          ...localPlayers,
        ]);

        expect(result).toBe('Pat touches Jessica.');
      });

      it('leaves a role token literal when the roster cannot fill it (known gap)', () => {
        restore = setRandomSource(sequenceSource([0.5]));
        const subOnly = localPlayers.filter((p) => p.role === 'sub');

        const result = actionStringReplacement('{dom} touches {sub}.', 'vers', 'Pat', [
          versPlayer,
          ...subOnly,
        ]);

        // The vers player took sub, and nobody on the roster can be dom, so the
        // raw token reaches the player. Pinned as-is: hiding it would mean
        // choosing a fallback (name the only other player? use "a dominant"?),
        // which is a content decision, not a refactor.
        expect(result).toBe('{dom} touches Pat.');
      });
    });
  });

  describe('the vers coin-flip outside local multiplayer', () => {
    let restore: (() => void) | undefined;

    afterEach(() => {
      restore?.();
      restore = undefined;
    });

    it('names the vers player as dom when the coin lands under half', () => {
      restore = setRandomSource(sequenceSource([0.49]));

      const result = actionStringReplacement('{dom} touches {sub}.', 'vers', 'Pat');

      // Outside local multiplayer the other role has no roster to draw from, so
      // it falls back to the generic term rather than leaking a raw token.
      expect(result).toBe('Pat touches another player.');
    });

    it('names the vers player as sub when the coin lands at or above half', () => {
      restore = setRandomSource(sequenceSource([0.5]));

      const result = actionStringReplacement('{dom} touches {sub}.', 'vers', 'Pat');

      expect(result).toBe('Another player touches Pat.');
    });

    it('reuses one draw for both role checks in a single action', () => {
      // Two draws would let {dom} and {sub} both resolve to the same player, or
      // neither: the second value decides the second check.
      restore = setRandomSource(sequenceSource([0.49, 0.5]));

      const result = actionStringReplacement('{dom} rewards {sub}.', 'vers', 'Pat');

      // 0.49 makes Pat the dom. A second draw (0.5) would also make {sub} match,
      // naming Pat twice.
      expect(result).toBe('Pat rewards another player.');
    });
  });

  describe('online/solo mode', () => {
    // Solo and online know exactly one body: the reader's. A pipe aimed at
    // anyone else must not answer with it.
    it('keeps a |dom token neutral when the reader is the sub', () => {
      const result = actionStringReplacement(
        '{dom} rubs {genital|dom} on {sub}.',
        'sub',
        'Alex',
        undefined,
        false,
        'female',
        'en'
      );

      expect(result).toBe('Another player rubs genitals on Alex.');
    });

    it("uses the reader's anatomy for a |dom token when the reader is the dom", () => {
      const result = actionStringReplacement(
        '{dom} rubs {genital|dom} on {sub}.',
        'dom',
        'Alex',
        undefined,
        false,
        'female',
        'en'
      );

      expect(result).toBe('Alex rubs pussy on another player.');
    });

    it('replaces anatomy placeholders with provided gender (male)', () => {
      const result = actionStringReplacement(
        'Touch your {genital}.',
        'sub',
        'Mike',
        undefined,
        false,
        'male',
        'en'
      );

      expect(result).toBe('Touch your dick.');
    });

    it('replaces anatomy placeholders with provided gender (female)', () => {
      const result = actionStringReplacement(
        'Touch your {genital}.',
        'sub',
        'Jessica',
        undefined,
        false,
        'female',
        'en'
      );

      expect(result).toBe('Touch your pussy.');
    });

    it('uses strapon for female dom on a penetrative tile', () => {
      const result = actionStringReplacement(
        'Use your {genital}.',
        'dom',
        'Sarah',
        undefined,
        false,
        'female',
        'en',
        true
      );

      expect(result).toBe('Use your strapon.');
    });

    it('keeps real anatomy for female dom on a non-penetrative tile (bating regression)', () => {
      // Bare {genital} in solo/remote previously always strapped female doms (path 2,
      // ungated). With an explicit non-penetrative flag it must stay real anatomy.
      const result = actionStringReplacement(
        'Touch your {genital}.',
        'dom',
        'Sarah',
        undefined,
        false,
        'female',
        'en',
        false
      );

      expect(result).toBe('Touch your pussy.');
    });

    it('does not auto-strap when the penetrative flag is omitted (no keyword detection)', () => {
      // Strapon is a default-content feature; without an explicit flag (custom
      // tiles) the genital stays real anatomy even if the text reads penetrative.
      const result = actionStringReplacement(
        'Push your {genital} deep inside.',
        'dom',
        'Sarah',
        undefined,
        false,
        'female',
        'en'
      );

      expect(result).toBe('Push your pussy deep inside.');
    });

    it('handles undefined gender (defaults to neutral)', () => {
      const result = actionStringReplacement(
        'Touch your {genital}.',
        'sub',
        'Player',
        undefined,
        false,
        undefined,
        'en'
      );

      expect(result).toBe('Touch your genitals.');
    });

    it('replaces role placeholder with player name', () => {
      const result = actionStringReplacement(
        '{player} does something.',
        'sub',
        'Mike',
        undefined,
        false,
        'male',
        'en'
      );

      expect(result).toBe('Mike does something.');
    });

    it('replaces {dom} placeholder for dom player', () => {
      const result = actionStringReplacement(
        '{dom} commands {sub}.',
        'dom',
        'Mike',
        undefined,
        false,
        'male',
        'en'
      );

      expect(result).toBe('Mike commands another player.');
    });
  });

  describe('capitalization', () => {
    it('capitalizes first letter', () => {
      const result = actionStringReplacement(
        '{player} does something.',
        'sub',
        'mike',
        undefined,
        false,
        'male',
        'en'
      );

      expect(result.charAt(0)).toBe('M');
    });

    it('capitalizes after period', () => {
      const result = actionStringReplacement(
        '{player} does this. {player} does that.',
        'sub',
        'mike',
        undefined,
        false,
        'male',
        'en'
      );

      expect(result).toMatch(/\. M/);
    });
  });

  describe('edge cases', () => {
    it('handles empty action string', () => {
      const result = actionStringReplacement('', 'sub', 'Mike', undefined, false, 'male', 'en');

      expect(result).toBe('');
    });

    it('handles action with no placeholders', () => {
      const result = actionStringReplacement(
        'No placeholders here.',
        'sub',
        'Mike',
        undefined,
        false,
        'male',
        'en'
      );

      expect(result).toBe('No placeholders here.');
    });

    it('handles mixed placeholder types', () => {
      const result = actionStringReplacement(
        '{player} touches {pronoun_possessive} {genital}.',
        'sub',
        'Mike',
        undefined,
        false,
        'male',
        'en'
      );

      expect(result).toBe('Mike touches his dick.');
    });

    it('handles non-binary gender when explicitly specified', () => {
      const result = actionStringReplacement(
        'Touch {pronoun_possessive} {genital}.',
        'sub',
        'Player',
        undefined,
        false,
        'non-binary',
        'en'
      );

      expect(result).toBe('Touch their genitals.');
    });
  });

  describe('locale support', () => {
    it('uses Spanish anatomy terms', () => {
      const result = actionStringReplacement(
        'Toca tu {genital}.',
        'sub',
        'Juan',
        undefined,
        false,
        'male',
        'es'
      );

      expect(result).toBe('Toca tu polla.');
    });

    it('uses French anatomy terms', () => {
      const result = actionStringReplacement(
        'Touche ton {genital}.',
        'sub',
        'Pierre',
        undefined,
        false,
        'male',
        'fr'
      );

      expect(result).toBe('Touche ton bite.');
    });

    it('defaults to English if locale not specified', () => {
      const result = actionStringReplacement(
        'Touch your {genital}.',
        'sub',
        'Mike',
        undefined,
        false,
        'male'
        // locale omitted
      );

      expect(result).toBe('Touch your dick.');
    });
  });
});
