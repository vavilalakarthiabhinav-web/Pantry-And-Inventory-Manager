#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>
#include <time.h>

#define VISITOR_FILE "visitors.txt"
#define BLOCKED_FILE "blocked.txt"

// Cross-platform case-insensitive string comparison
int equals_ignore_case(const char *a, const char *b) {
    while (*a && *b) {
        if (tolower((unsigned char)*a) != tolower((unsigned char)*b))
            return 0;
        a++;
        b++;
    }
    return *a == '\0' && *b == '\0';
}

// Get current formatted time: YYYY-MM-DD HH:MM:SS
void get_current_time(char *buffer, size_t size) {
    time_t now = time(NULL);
    struct tm *t = localtime(&now);
    strftime(buffer, size, "%Y-%m-%d %H:%M:%S", t);
}

// Check if a visitor is in blocked.txt
int is_blocked(const char *name) {
    FILE *fp = fopen(BLOCKED_FILE, "r");
    if (!fp) return 0;

    char line[128];
    while (fgets(line, sizeof(line), fp)) {
        line[strcspn(line, "\r\n")] = 0; // Strip newline
        if (equals_ignore_case(line, name)) {
            fclose(fp);
            return 1;
        }
    }
    fclose(fp);
    return 0;
}

// Generate next sequential ID
int get_next_id() {
    FILE *fp = fopen(VISITOR_FILE, "r");
    if (!fp) return 1;

    int count = 0;
    char line[512];
    while (fgets(line, sizeof(line), fp)) {
        if (strlen(line) > 1) count++;
    }
    fclose(fp);
    return count + 1;
}

// Command: add <name> <purpose> <person_to_meet>
void add_visitor(const char *name, const char *purpose, const char *meet) {
    if (is_blocked(name)) {
        printf("BLOCKED: %s is on the blocked persons list.\n", name);
        exit(1);
    }

    int id = get_next_id();
    char in_time[32];
    get_current_time(in_time, sizeof(in_time));

    FILE *fp = fopen(VISITOR_FILE, "a");
    if (!fp) {
        printf("ERROR: Could not open %s\n", VISITOR_FILE);
        exit(1);
    }

    fprintf(fp, "%d|%s|%s|%s|%s|INSIDE\n", id, name, purpose, meet, in_time);
    fclose(fp);
    printf("SUCCESS: Checked in %s (ID: %d) at %s\n", name, id, in_time);
}

// Command: checkout <id>
void checkout_visitor(int target_id) {
    FILE *fp = fopen(VISITOR_FILE, "r");
    if (!fp) {
        printf("ERROR: No visitor records found.\n");
        exit(1);
    }

    FILE *temp = fopen("temp.txt", "w");
    char line[512];
    int found = 0;
    char out_time[32];
    get_current_time(out_time, sizeof(out_time));

    while (fgets(line, sizeof(line), fp)) {
        int id;
        char name[100], purpose[150], meet[100], in_time[32], status[32];

        if (sscanf(line, "%d|%99[^|]|%149[^|]|%99[^|]|%31[^|]|%31[^\r\n]",
                   &id, name, purpose, meet, in_time, status) == 6) {
            if (id == target_id && strcmp(status, "INSIDE") == 0) {
                fprintf(temp, "%d|%s|%s|%s|%s|%s\n", id, name, purpose, meet, in_time, out_time);
                found = 1;
            } else {
                fprintf(temp, "%s", line);
            }
        }
    }

    fclose(fp);
    fclose(temp);
    remove(VISITOR_FILE);
    rename("temp.txt", VISITOR_FILE);

    if (found)
        printf("SUCCESS: Visitor ID %d checked out at %s\n", target_id, out_time);
    else
        printf("ERROR: Active visitor ID %d not found.\n", target_id);
}

// Command: block <name>
void block_person(const char *name) {
    if (is_blocked(name)) {
        printf("INFO: %s is already blocked.\n", name);
        return;
    }
    FILE *fp = fopen(BLOCKED_FILE, "a");
    if (!fp) exit(1);
    fprintf(fp, "%s\n", name);
    fclose(fp);
    printf("SUCCESS: %s added to blocked list.\n", name);
}

// Command: list (all) or inside (active only)
void list_visitors(int only_inside) {
    FILE *fp = fopen(VISITOR_FILE, "r");
    if (!fp) return;

    char line[512];
    while (fgets(line, sizeof(line), fp)) {
        if (!only_inside || strstr(line, "|INSIDE") != NULL) {
            printf("%s", line);
        }
    }
    fclose(fp);
}

int main(int argc, char *argv[]) {
    if (argc < 2) {
        printf("Usage: visitor [add|checkout|block|list|inside] ...\n");
        return 1;
    }

    if (strcmp(argv[1], "add") == 0 && argc == 5) {
        add_visitor(argv[2], argv[3], argv[4]);
    } else if (strcmp(argv[1], "checkout") == 0 && argc == 3) {
        checkout_visitor(atoi(argv[2]));
    } else if (strcmp(argv[1], "block") == 0 && argc == 3) {
        block_person(argv[2]);
    } else if (strcmp(argv[1], "list") == 0) {
        list_visitors(0);
    } else if (strcmp(argv[1], "inside") == 0) {
        list_visitors(1);
    } else {
        printf("Invalid command or arguments.\n");
        return 1;
    }
    return 0;
}