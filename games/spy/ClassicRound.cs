using System.Security.Cryptography;

namespace Games.Spy;

public sealed record PrivateCard(bool IsSpy, string? Word);
public sealed record RoundResult(string Word, IReadOnlyList<Guid> Spies);

public sealed class ClassicRound
{
    private readonly HashSet<Guid> members;
    private readonly HashSet<Guid> spies;
    private readonly string word;
    private bool finished;

    private ClassicRound(HashSet<Guid> members, HashSet<Guid> spies, string word)
    {
        this.members = members;
        this.spies = spies;
        this.word = word;
    }

    public static ClassicRound Deal(IReadOnlyList<Guid> players, int spyCount, string word)
    {
        ArgumentNullException.ThrowIfNull(players);
        if (string.IsNullOrWhiteSpace(word))
            throw new ArgumentException("A round needs a secret word.", nameof(word));

        var order = players.ToArray();
        var members = order.ToHashSet();
        if (members.Count != order.Length || members.Contains(Guid.Empty))
            throw new ArgumentException("Player IDs must be unique and nonempty.", nameof(players));
        if (spyCount < 1 || spyCount > (order.Length - 1) / 2)
            throw new ArgumentOutOfRangeException(nameof(spyCount));

        for (int i = 0; i < spyCount; i++)
        {
            int pick = RandomNumberGenerator.GetInt32(i, order.Length);
            (order[i], order[pick]) = (order[pick], order[i]);
        }
        return new ClassicRound(members, order.Take(spyCount).ToHashSet(), word);
    }

    // The room server supplies the ID from the authenticated player's session.
    public PrivateCard ReadCard(Guid player)
    {
        if (!members.Contains(player))
            throw new UnauthorizedAccessException();
        return spies.Contains(player) ? new(true, null) : new(false, word);
    }

    public void Finish() => finished = true;

    public RoundResult ReadResult() => finished
        ? new(word, spies.ToArray())
        : throw new InvalidOperationException("The round is still active.");
}
