export const dynamic = "force-static";

export async function GET() {
  return Response.json(
    {
      applinks: {
        apps: [],
        details: [
          {
            appIDs: ["5R76FYRM7J.Manna.scrolls"],
            components: [
              { "/": "/user/*", comment: "Scrolls profile links" },
              { "/": "/scroll/*", comment: "Scrolls post links" },
            ],
          },
        ],
      },
    },
    {
      headers: {
        "content-type": "application/json",
      },
    },
  );
}
