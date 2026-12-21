package cl.duoc.dsy2205.forum.controller;

import cl.duoc.dsy2205.forum.dto.ForumDtos.*;
import cl.duoc.dsy2205.forum.security.SecurityConfig;
import cl.duoc.dsy2205.forum.service.ForumService;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ForumController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties="app.jwt-secret=test-only-signing-key-at-least-32-characters")
class ForumApiTest {
    @Autowired MockMvc mvc;
    @MockitoBean ForumService service;
    final LocalDateTime now=LocalDateTime.now();
    final TopicResponse topic=new TopicResponse(4L,"Tema","Contenido","ACTIVE",2L,"Java",3L,"Ana",now,now,1);
    final CommentResponse comment=new CommentResponse(5L,"Respuesta","ACTIVE","Ana",4L,now);

    @Test
    void publicReadsReturnJson() throws Exception {
        when(service.categories()).thenReturn(List.of(new CategoryResponse(2L,"Java","Programación")));
        when(service.allActiveTopics()).thenReturn(List.of(topic));
        when(service.search("Tema",2L,3L)).thenReturn(List.of(new TopicSearchResponse(4L,"Tema","Java","ana",now,1L)));
        when(service.categoryActivity()).thenReturn(List.of(new CategoryActivity("Java",1,1)));
        when(service.topic(4L)).thenReturn(topic);
        when(service.commentsFor(4L)).thenReturn(List.of(comment));
        mvc.perform(get("/api/categories")).andExpect(status().isOk()).andExpect(jsonPath("$[0].name").value("Java"));
        mvc.perform(get("/api/topics")).andExpect(status().isOk());
        mvc.perform(get("/api/topics/search").param("term","Tema").param("categoryId","2").param("authorId","3"))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].author").value("ana"));
        mvc.perform(get("/api/reports/categories")).andExpect(status().isOk());
        mvc.perform(get("/api/topics/4")).andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Tema"));
        mvc.perform(get("/api/topics/4/comments")).andExpect(status().isOk()).andExpect(jsonPath("$[0].body").value("Respuesta"));
    }

    @Test
    void validatesAndProtectsAllWrites() throws Exception {
        String topicBody="{\"title\":\"Tema\",\"body\":\"Contenido\",\"categoryId\":2}";
        String commentBody="{\"body\":\"Respuesta\"}";
        var member=jwt().jwt(j->j.subject("ana")).authorities(new SimpleGrantedAuthority("ROLE_USER"));
        var admin=jwt().jwt(j->j.subject("admin")).authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
        mvc.perform(post("/api/topics").contentType("application/json").content(topicBody)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/topics").with(member).contentType("application/json").content("{}")).andExpect(status().isBadRequest());
        when(service.createTopic(any(),eq("ana"))).thenReturn(topic);
        when(service.updateTopic(eq(4L),any(),eq("ana"),eq(false))).thenReturn(topic);
        when(service.createComment(eq(4L),any(),eq("ana"))).thenReturn(comment);
        when(service.updateComment(eq(5L),any(),eq("admin"),eq(true))).thenReturn(comment);
        mvc.perform(post("/api/topics").with(member).contentType("application/json").content(topicBody)).andExpect(status().isCreated());
        mvc.perform(put("/api/topics/4").with(member).contentType("application/json").content(topicBody)).andExpect(status().isOk());
        mvc.perform(delete("/api/topics/4").with(admin)).andExpect(status().isNoContent());
        mvc.perform(post("/api/topics/4/comments").with(member).contentType("application/json").content(commentBody)).andExpect(status().isCreated());
        mvc.perform(put("/api/comments/5").with(admin).contentType("application/json").content(commentBody)).andExpect(status().isOk());
        mvc.perform(delete("/api/comments/5").with(member)).andExpect(status().isNoContent());
        verify(service).deleteTopic(4L,"admin",true);
        verify(service).deleteComment(5L,"ana",false);
    }
}
